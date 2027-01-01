# F-09 moderasi dan quadratic effect, F-10 higher-order construct.

moderated_data <- function(n = 400, seed = 7, interaction = 0.25) {
  with_seed(seed, {
    x <- stats::rnorm(n)
    m <- 0.3 * x + sqrt(0.91) * stats::rnorm(n)
    y <- 0.4 * x + 0.3 * m + interaction * x * m + 0.7 * stats::rnorm(n)
    items <- function(score, name) {
      stats::setNames(as.data.frame(vapply(1:3, function(k) 0.85 * score + 0.5 * stats::rnorm(n), numeric(n))), paste0(name, 1:3))
    }
    cbind(items(x, "x"), items(m, "m"), items(y, "y"))
  })
}

moderated_model <- function(interactions = list(c("X", "M", "Y"))) {
  pls_model(list(construct("X", paste0("x", 1:3)), construct("M", paste0("m", 1:3)), construct("Y", paste0("y", 1:3))),
            list(c("X", "Y"), c("M", "Y")), interactions)
}

higher_model <- function(mode = "reflective", ...) {
  pls_model(
    list(
      construct("COMP", paste0("comp_", 1:3)), construct("LIKE", paste0("like_", 1:3)), construct("ATTR", paste0("attr_", 1:3), "formative"),
      list(name = "REP", mode = mode, components = c("COMP", "LIKE")),
      construct("CUSA", "cusa"), construct("CUSL", paste0("cusl_", 1:3))
    ),
    list(c("ATTR", "REP"), c("REP", "CUSA"), c("REP", "CUSL"), c("CUSA", "CUSL")), ...
  )
}

test_that("F-09: koefisien interaksi sama dengan regresi atas skor konstruk", {
  fit <- estimate_pls(moderated_data(), moderated_model())
  scores <- as.data.frame(construct_scores(fit))
  reference <- stats::lm(Y ~ X * M, scores)
  expect_equal(unname(fit$paths[c("X", "M", "X \u00d7 M"), "Y"]), unname(stats::coef(reference)[-1]))
  expect_equal(unname(fit$r2["Y"]), summary(reference)$r.squared)
  smaller <- summary(stats::lm(Y ~ X + M, scores))$r.squared
  expect_equal(fit$f2["X \u00d7 M", "Y"], (fit$r2[["Y"]] - smaller) / (1 - fit$r2[["Y"]]))
  expect_equal(unname(adjusted_r2(fit)), summary(reference)$adj.r.squared)
  # Bobot mengikuti model main effect.
  expect_equal(fit$weights, estimate_pls(moderated_data(), moderated_model(NULL))$weights)
})

test_that("F-09: hasil moderasi dan quadratic effect cocok dengan cSEM", {
  skip_if_not_installed("cSEM")
  for (terms in list(list(c("X", "M", "Y")), list(c("X", "X", "Y")), list(c("X", "M", "Y"), c("M", "M", "Y")))) {
    check <- crosscheck_csem(estimate_pls(moderated_data(), moderated_model(terms)))
    expect_equal(check$status, "match", label = check$message)
    # Bobot identik; koefisien berselisih O(1/n) karena pembagi momennya berbeda.
    expect_lt(check$max_difference, 1 / 400)
  }
})

test_that("F-09: hasil moderasi mendekati seminr two-stage", {
  skip_if_not_installed("seminr")
  data <- moderated_data()
  part <- function(name) seminr::composite(name, seminr::multi_items(tolower(name), 1:3))
  reference <- suppressMessages(seminr::estimate_pls(
    data, seminr::constructs(part("X"), part("M"), part("Y"), seminr::interaction_term("X", "M", method = seminr::two_stage)),
    seminr::relationships(seminr::paths(c("X", "M", "X*M"), "Y"))
  ))
  fit <- estimate_pls(data, moderated_model())
  # seminr membakukan istilah interaksi dan mengestimasi ulang bobot dengan
  # istilah itu di dalam model, jadi selisih kecil memang diharapkan.
  spread <- stats::sd(construct_scores(fit)[, "X"] * construct_scores(fit)[, "M"])
  expect_equal(fit$paths["X \u00d7 M", "Y"] * spread, reference$path_coef["X*M", "Y"], tolerance = 0.05)
})

test_that("F-09: simple slope mengikuti turunannya", {
  fit <- estimate_pls(moderated_data(), moderated_model(list(c("X", "M", "Y"), c("X", "X", "Y"))))
  b <- fit$paths[, "Y"]
  slopes <- parameter_groups(fit)$slopes
  expect_equal(unname(slopes[1:3]), unname(b["X"] + c(-1, 0, 1) * b["X \u00d7 M"]))
  expect_equal(unname(slopes[4:6]), unname(b["X"] + 2 * c(-1, 0, 1) * b["X\u00b2"]))
  expect_match(names(slopes)[1], "X -> Y (M \u22121 SD)", fixed = TRUE)
})

test_that("F-09: interval menemukan interaksi yang ada dan jarang menemukan yang tidak ada", {
  skip_on_cran()
  detected <- function(size) {
    mean(vapply(1:40, function(seed) {
      fit <- estimate_pls(moderated_data(200, seed, size), moderated_model())
      paths <- bootstrap_pls(fit, 200)$tables$paths
      !includes_zero(paths[grepl("\u00d7", paths$parameter), ])
    }, NA))
  }
  expect_gt(detected(0.25), 0.8)
  expect_lte(detected(0), 0.15)
})

test_that("F-09: PLSpredict memakai istilah interaksi", {
  data <- moderated_data(interaction = 0.5)
  with_term <- predict_pls(estimate_pls(data, moderated_model()), repetitions = 2)
  without <- predict_pls(estimate_pls(data, moderated_model(NULL)), repetitions = 2)
  expect_true(all(with_term$rmse_pls < without$rmse_pls))
  expect_equal(with_term$rmse_lm, without$rmse_lm)
})

test_that("F-09: interaksi yang tidak masuk akal ditolak dengan alasan", {
  expect_user_error(moderated_model(list(c("X", "Z", "Y"))), "tidak ada")
  expect_user_error(moderated_model(list(c("X", "Y", "M"))), "main effect")
  expect_user_error(moderated_model(list(c("X", "M", "Y"), c("M", "X", "Y"))), "dua kali")
  expect_user_error(estimate_pls(moderated_data(), moderated_model(), consistent = TRUE), "PLSc")
  binary <- moderated_data(100)
  binary[c("x1", "x2", "x3")] <- rep(c(0, 1), 50)
  model <- pls_model(list(construct("X", "x1"), construct("Y", "y1")), list(c("X", "Y")), list(c("X", "X", "Y")))
  expect_user_error(estimate_pls(binary, model), "tidak bervariasi")
})

test_that("F-10: higher-order construct cocok dengan seminr two-stage", {
  skip_if_not_installed("seminr")
  data <- seminr::corp_rep_data
  data[data == -99] <- NA
  for (mode in c("reflective", "formative")) {
    reference <- suppressMessages(seminr::estimate_pls(
      data,
      seminr::constructs(
        seminr::composite("COMP", seminr::multi_items("comp_", 1:3)), seminr::composite("LIKE", seminr::multi_items("like_", 1:3)),
        seminr::composite("ATTR", seminr::multi_items("attr_", 1:3), weights = seminr::mode_B),
        seminr::higher_composite("REP", c("COMP", "LIKE"), method = seminr::two_stage,
                                 weights = if (mode == "reflective") seminr::mode_A else seminr::mode_B),
        seminr::composite("CUSA", seminr::single_item("cusa")), seminr::composite("CUSL", seminr::multi_items("cusl_", 1:3))
      ),
      seminr::relationships(seminr::paths("ATTR", "REP"), seminr::paths("REP", c("CUSA", "CUSL")), seminr::paths("CUSA", "CUSL")),
      missing = seminr::mean_replacement, missing_value = NA
    ))
    fit <- estimate_pls(data, higher_model(mode))
    edges <- which(fit$model$inner > 0, arr.ind = TRUE)
    names <- fit$model$constructs
    expect_equal(unname(fit$paths[edges]), unname(reference$path_coef[cbind(names[edges[, 1]], names[edges[, 2]])]), tolerance = 1e-5)
    expect_equal(unname(fit$weights[c("COMP", "LIKE"), "REP"]), unname(reference$outer_weights[c("COMP", "LIKE"), "REP"]), tolerance = 1e-5)
  }
})

test_that("F-10: komponen ikut dinilai, dan bootstrap mengulang kedua tahap", {
  case <- reputation()
  fit <- estimate_pls(case$data, higher_model(interactions = list(c("REP", "CUSA", "CUSL"))))
  expect_setequal(rownames(fit$reliability), c("REP", "CUSL", "COMP", "LIKE"))
  tables <- result_tables(fit)
  expect_true(all(c("comp_1", "like_3", "COMP") %in% tables$indicators$indicator))
  expect_equal(tables$indicators$construct[tables$indicators$indicator == "comp_1"], "COMP")
  expect_true("COMP <-> LIKE" %in% tables$htmt$parameter)
  bootstrap <- bootstrap_pls(fit, 200)
  loading <- bootstrap$tables$loadings
  expect_true(all(loading$se[loading$parameter %in% c("comp_1", "COMP")] > 0))
  # Galat baku dari pengulangan dua tahap yang ditulis terpisah.
  draws <- with_seed(3, replicate(200, {
    rows <- sample(nrow(case$data), replace = TRUE)
    estimate_pls(case$data[rows, ], higher_model())$paths["ATTR", "REP"]
  }))
  expect_equal(bootstrap$tables$paths$se[1], stats::sd(draws), tolerance = 0.25)
  expect_equal(predict_pls(fit, repetitions = 1)$construct, c("CUSA", rep("CUSL", 3)))
  result <- run_analysis(case$data, higher_model(), list(bootstrap = 100))
  expect_true(all(vapply(result$tables, NROW, 0L)[c("paths", "indicators", "prediction")] > 0))
})

test_that("F-10: susunan komponen yang salah ditolak", {
  base <- list(construct("A", c("a1", "a2")), construct("B", c("b1", "b2")), construct("Y", "y1"))
  higher <- function(components, name = "H") list(name = name, mode = "reflective", components = components)
  expect_user_error(pls_model(c(base, list(higher("A"))), list(c("H", "Y"))), "dua komponen")
  expect_user_error(pls_model(c(base, list(higher(c("A", "Z")))), list(c("H", "Y"))), "tidak ada")
  expect_user_error(pls_model(c(base, list(higher(c("A", "B")))), list(c("H", "Y"), c("A", "Y"))), "jalur sendiri")
  expect_user_error(pls_model(c(base, list(higher(c("A", "B")), higher(c("H", "Y"), "G"))), list(c("G", "Y"))), "komponen")
})

test_that("skrip R unduhan membangun model yang sama", {
  model <- higher_model("formative", interactions = list(c("REP", "CUSA", "CUSL"), c("CUSA", "CUSA", "CUSL")))
  script <- parse(text = report_script(model, complete_settings(list())))
  assignment <- Filter(function(code) identical(as.character(code[[2]]), "model"), as.list(script)[vapply(script, length, 0L) == 3])
  rebuilt <- eval(assignment[[1]][[3]])
  expect_equal(rebuilt, model)
})

local_model <- function(interactions = NULL, mediated = TRUE) {
  one <- function(name) list(name = name, mode = "reflective", indicators = tolower(name))
  pls_model(lapply(c("X", "W", "M", "Y"), one), list(c("X", "M"), c("W", "M"), c("M", "Y"), c("X", "Y")), interactions)
}
local_people <- function(n = 400, share = 0.5) {
  set.seed(11)
  x <- rnorm(n)
  w <- if (share == 0.5) rnorm(n) else rbinom(n, 1, share)
  m <- 0.7 * x * w + rnorm(n, sd = 0.6)
  data.frame(x, w, m, y = 0.6 * m + 0.5 * m^2 + rnorm(n, sd = 0.6))
}

test_that("F-10 komponen tidak boleh bernama sama dengan indikator", {
  set_language("en")
  on.exit(set_language("id"))
  parts <- list(
    list(name = "A", mode = "reflective", indicators = c("A", "a2")), list(name = "B", mode = "reflective", indicators = c("b1", "b2")),
    list(name = "Y", mode = "reflective", indicators = "y1"), list(name = "H", mode = "reflective", components = c("A", "B"))
  )
  expect_error(pls_model(parts, list(c("H", "Y"))), "indicator", class = "simpulsem_user_error")
})

test_that("F-09 nama istilah yang melebur dan komponen sebagai moderator ditolak", {
  set_language("en")
  on.exit(set_language("id"))
  names <- c("A", "B \u00d7 C", "A \u00d7 B", "C", "Y")
  constructs <- Map(function(name, item) list(name = name, mode = "reflective", indicators = item), names, letters[1:5])
  paths <- lapply(names[1:4], function(name) c(name, "Y"))
  expect_error(pls_model(constructs, paths, list(c(names[1:2], "Y"), c(names[3:4], "Y"))), "same name", class = "simpulsem_user_error")
})

test_that("F-07 F-09 PLSpredict tidak bias bila anggota istilah nonlinear endogen", {
  set_language("en")
  on.exit(set_language("id"))
  data <- local_people()
  fit <- estimate_pls(data, local_model(list(c("M", "M", "Y"))))
  train <- 1:300
  predicted <- predict_fold(as.matrix(data[train, ]), as.matrix(data[-train, ]), fit, c("x", "w"), "y")
  # Bias rancangan lama sekitar -0,4; galat baku rerata 100 responden sekitar 0,12.
  expect_lt(abs(mean(data$y[-train] - predicted$pls)), 0.3)
  expect_lt(abs(mean(predicted$pls) - mean(data$y[train])), 0.15)
})

test_that("F-09 mediasi dan kalimat main effect yang bersyarat diberi tahu", {
  set_language("en")
  on.exit(set_language("id"))
  result <- run_analysis(local_people(), local_model(list(c("X", "W", "M"))), list(bootstrap = 200, seed = 1))
  expect_match(result$tables$indirect$type[1], "interaction")
  titles <- vapply(result$findings, function(f) f$title, "")
  expect_true(any(grepl("depend on a moderator|Moderated mediation is not established", titles)))
  expect_true(any(grepl("X is related to M at the average level of \"W\"", result$sentences) |
                    grepl("X was .* related to M at the average level of \"W\"", result$sentences)))
})

test_that("F-09 moderator dua nilai: slope kedua kelompok sama dengan regresi per kelompok", {
  set_language("en")
  on.exit(set_language("id"))
  data <- local_people(share = 0.1)
  model <- local_model(list(c("X", "W", "M")))
  fit <- estimate_pls(data, model)
  z <- as.data.frame(scale(data))
  slopes <- vapply(split(z, data$w), function(part) coef(lm(m ~ x, part))[["x"]], 0)
  row <- model$interactions[1, ]
  text <- group_text(fit, row)
  for (slope in slopes) expect_match(text, number_text(slope), fixed = TRUE)
})

test_that("F-09 arah perubahan slope disebut benar bila semua slope negatif", {
  set_language("en")
  on.exit(set_language("id"))
  row <- data.frame(predictor = "X", moderator = "W", target = "Y")
  expect_match(moderation_text(row, "negative", TRUE), "more negative")
  expect_match(moderation_text(row, "negative", FALSE), "less positive")
  expect_match(moderation_text(row, "positive", TRUE), "less negative")
})

test_that("F-10 FR-008 higher-order construct endogen dijelaskan di PLSpredict", {
  set_language("en")
  on.exit(set_language("id"))
  fit <- list(model = list(endogenous = "H", indicators = list(H = c("A", "B")), measured = list(parts = c("A", "B"))))
  expect_match(judge_prediction(fit, NULL)[[1]]$text, "Higher-order")
})

test_that("F-09 interaksi di jalur langsung tidak membuat indirect effect bersyarat", {
  set_language("en")
  on.exit(set_language("id"))
  one <- function(name) list(name = name, mode = "reflective", indicators = tolower(name))
  model <- pls_model(lapply(c("X", "W", "M", "Y"), one), list(c("X", "M"), c("M", "Y"), c("X", "Y"), c("W", "Y")), list(c("X", "W", "Y")))
  set.seed(5)
  x <- rnorm(400)
  w <- rnorm(400)
  m <- 0.5 * x + rnorm(400)
  result <- run_analysis(data.frame(x, w, m, y = 0.5 * m + 0.3 * x * w + rnorm(400)), model, list(bootstrap = 200, seed = 1))
  expect_match(result$tables$indirect$type[1], "significant; type depends")
  titles <- vapply(result$findings, function(f) f$title, "")
  expect_true("Significant mediation" %in% titles)
})

test_that("F-09 moderator dua nilai tetap dikenali bila ada sel kosong", {
  data <- local_people(share = 0.3)
  data$w[1:5] <- NA
  model <- local_model(list(c("X", "W", "M")))
  expect_true(nzchar(group_text(estimate_pls(data, model), model$interactions[1, ])))
})

test_that("FR-009 F-09 toleransi cSEM longgar hanya untuk persamaan yang memuat interaksi", {
  fit <- estimate_pls(local_people(), local_model(list(c("X", "W", "M"))))
  tolerance <- matrix(crosscheck_tolerance(fit, "paths"), nrow(fit$paths), dimnames = dimnames(fit$paths))
  expect_gt(tolerance["X", "M"], CROSSCHECK_TOLERANCE)
  expect_equal(tolerance["M", "Y"], CROSSCHECK_TOLERANCE)
  expect_equal(crosscheck_tolerance(fit, "weights"), CROSSCHECK_TOLERANCE)
})
