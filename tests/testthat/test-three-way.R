# F-28: interaksi tiga arah.
three_way_case <- function(n = 300, effect = 0.3, seed = 7, order = c("X", "W", "Z")) {
  withr::with_seed(seed, {
    latent <- matrix(stats::rnorm(3 * n), n) %*% chol(matrix(c(1, 0.3, 0.2, 0.3, 1, 0.25, 0.2, 0.25, 1), 3))
    x <- latent[, 1]
    w <- latent[, 2]
    z <- latent[, 3]
    y <- 0.3 * x + 0.2 * w + 0.1 * z + 0.15 * x * w + 0.1 * x * z + effect * x * w * z + stats::rnorm(n, sd = 0.7)
    data <- as.data.frame(cbind(x, x, w, w, z, z, y, y) + stats::rnorm(8 * n, sd = 0.3))
  })
  names(data) <- c("x1", "x2", "w1", "w2", "z1", "z2", "y1", "y2")
  constructs <- lapply(c("X", "W", "Z", "Y"), function(name) construct(name, paste0(tolower(name), 1:2)))
  model <- pls_model(constructs, lapply(c("X", "W", "Z"), c, "Y"), three_way_terms(order))
  list(data = data, model = model)
}
three_way_terms <- function(o = c("X", "W", "Z")) {
  list(c(o[1], o[2], "Y"), c(o[1], o[3], "Y"), c(o[2], o[3], "Y"), c(o[1], o[2], "Y", o[3]))
}

test_that("F-28: koefisien, slope, dan f2 sama dengan lm() atas skor konstruk", {
  case <- three_way_case()
  fit <- estimate_pls(case$data, case$model)
  scores <- as.data.frame(construct_scores(fit))
  ols <- lm(Y ~ X * W * Z, scores)
  term <- "X \u00d7 W \u00d7 Z"
  expect_equal(unname(fit$paths[c("X", "W", "Z", "X \u00d7 W", "X \u00d7 Z", "W \u00d7 Z", term), "Y"]), unname(coef(ols)[-1]), tolerance = 1e-10)
  expect_equal(fit$r2[["Y"]], summary(ols)$r.squared, tolerance = 1e-10)
  # Slope X adalah selisih prediksi lm() bila X naik satu satuan.
  at <- function(x) predict(ols, data.frame(X = x, W = c(1, 1, -1, -1), Z = c(1, -1, 1, -1)))
  slopes <- unname(at(1) - at(0))
  expect_equal(three_way_slopes(fit, fit$model$interactions[4, ]), slopes, tolerance = 1e-10)
  pairs <- rbind(c(1, 3), c(2, 4), c(1, 2), c(3, 4), c(1, 4), c(2, 3))
  expect_equal(slope_differences(fit), slopes[pairs[, 1]] - slopes[pairs[, 2]], tolerance = 1e-10)
  # f2 = t2 / (n - 8).
  expect_equal(fit$f2[[term, "Y"]], summary(ols)$coefficients["X:W:Z", "t value"]^2 / (300 - 8), tolerance = 1e-8)
  # Grafik: tinggi dan slope keempat garis menghasilkan prediksi yang sama, di luar rata-rata Y.
  lines <- three_way_lines(fit, fit$model$interactions[4, ])
  expect_equal(vapply(lines, function(l) l$height + 0.5 * l$slope, 0), unname(at(0.5)) - mean(scores$Y), tolerance = 1e-10)
})

test_that("F-28: sama dengan cSEM", {
  skip_on_cran()
  skip_if_not_installed("cSEM")
  case <- three_way_case()
  fit <- estimate_pls(case$data, case$model)
  expect_equal(crosscheck_csem(fit)$status, "match")
  expect_match(csem_syntax(case$model)$text, "lv1.lv2.lv3", fixed = TRUE)
})

test_that("F-28: sifat yang diramalkan teori", {
  case <- three_way_case()
  fit <- estimate_pls(case$data, case$model)
  slopes <- three_way_slopes(fit, fit$model$interactions[4, ])
  b <- fit$paths[c("X", "X \u00d7 W \u00d7 Z"), "Y"]
  expect_equal(slopes[1] - slopes[2] - slopes[3] + slopes[4], 4 * b[[2]])
  expect_equal(mean(slopes), b[[1]])
  # Menukar W dan Z: koefisien tetap, garis 2 dan 3 bertukar.
  swapped <- estimate_pls(case$data, three_way_case(order = c("X", "Z", "W"))$model)
  expect_equal(three_way_slopes(swapped, swapped$model$interactions[4, ]), slopes[c(1, 3, 2, 4)], tolerance = 1e-8)
  # Membalik arah Z membalik tanda interaksinya.
  flipped <- case$data
  flipped[c("z1", "z2")] <- -flipped[c("z1", "z2")]
  turned <- estimate_pls(flipped, case$model)
  expect_equal(abs(turned$paths[["X \u00d7 W \u00d7 Z", "Y"]]), abs(b[[2]]), tolerance = 1e-6)
})

test_that("F-28: suku orde rendah wajib, dan kesalahan dijelaskan", {
  constructs <- lapply(c("X", "W", "Z", "Y"), function(name) construct(name, paste0(tolower(name), 1:2)))
  paths <- lapply(c("X", "W", "Z"), c, "Y")
  expect_user_error(pls_model(constructs, paths, three_way_terms()[-3]), "W \u00d7 Z")
  expect_user_error(pls_model(constructs, paths, three_way_terms()[4]), "X \u00d7 W\", \"X \u00d7 Z\"")
  expect_user_error(pls_model(constructs, c(paths[-3], list(c("Z", "X"))), list(c("X", "W", "Y"), c("X", "W", "Y", "Z"))), "main effect")
  expect_user_error(pls_model(constructs, paths, list(c("X", "W", "Y"), c("X", "W", "Y", "W"))), "tiga konstruk")
  expect_user_error(pls_model(constructs, paths, c(three_way_terms(), list(c("Z", "X", "Y", "W")))), "dua kali")
  # Urutan interaksi dua arah boleh terbalik.
  expect_silent(pls_model(constructs, paths, list(c("W", "X", "Y"), c("Z", "X", "Y"), c("Z", "W", "Y"), c("X", "W", "Y", "Z"))))
})

test_that("F-28: analisis lengkap menyajikan empat slope, selisihnya, dan temuannya", {
  case <- three_way_case()
  result <- run_analysis(case$data, case$model, list(bootstrap = 300))
  slopes <- result$tables$slopes
  expect_equal(nrow(slopes), 3 * 3 + 4)
  expect_equal(slopes$parameter[10], "X -> Y (W +1 SD, Z +1 SD)")
  differences <- result$tables$slope_differences
  expect_equal(nrow(differences), 6)
  expect_equal(differences$p_holm, p.adjust(differences$p, "holm"))
  found <- Filter(function(f) f$title == "Interaksi tiga arah", result$findings)[[1]]
  expect_match(found$text, "bergantung pada \"Z\"")
  expect_match(found$text, "setelah koreksi Holm")
  # Interaksi dua arah di dalamnya tidak dinilai sendiri-sendiri.
  expect_false(any(vapply(result$findings, function(f) f$title == "Moderasi dan quadratic effect", NA)))
  expect_true(any(grepl("interaksi tiga arah", result$sentences, ignore.case = TRUE)))
  # BIC menghitung tiga arah sebagai satu prediktor tambahan.
  expect_equal(unname(colSums(case$model$structure)["Y"]), 7)
  expect_equal(nrow(predict_pls(estimate_pls(case$data, case$model), repetitions = 1)), 2)
})

test_that("F-28: sampel kecil dan sudut yang hampir kosong diperingatkan", {
  titles <- function(n) {
    case <- three_way_case(n, effect = 0)
    vapply(run_analysis(case$data, case$model, list(bootstrap = 200))$findings, function(f) f$text, "")
  }
  small <- grep("80%", titles(120), value = TRUE)
  expect_match(small[1], "120 responden")
  expect_false(any(grepl("sudah tergolong besar", titles(400))))
  # Batasnya n = 322 untuk f2 = 0,025 (T-28).
  expect_lte(THREE_WAY_POWER / (322 - 8), F2_INTERACTION[["large"]])
  expect_gt(THREE_WAY_POWER / (321 - 8), F2_INTERACTION[["large"]])
})

test_that("F-28: rute yang memuat interaksi tiga arah tidak diberi index", {
  case <- three_way_case()
  data <- cbind(case$data, v1 = case$data$y1 + stats::setNames(case$data$y2, NULL), v2 = case$data$y2 - 0.5 * case$data$x1)
  constructs <- lapply(c("X", "W", "Z", "Y", "V"), function(name) construct(name, paste0(tolower(name), 1:2)))
  model <- pls_model(constructs, c(lapply(c("X", "W", "Z"), c, "Y"), list(c("Y", "V"))), three_way_terms())
  expect_length(model$index$moderated, 0)
  result <- run_analysis(data, model, list(bootstrap = 100))
  expect_equal(NROW(result$tables$moderated), 0)
  expect_equal(NROW(result$tables$conditional), 0)
  text <- paste(vapply(result$findings, function(f) f$text, ""), collapse = " ")
  expect_false(grepl("NA|%s", text))
})

test_that("F-28: temuan rute dengan interaksi tiga arah tidak merujuk index yang tidak ada", {
  set.seed(8)
  s <- as.data.frame(matrix(rnorm(1200), 400, dimnames = list(NULL, c("X", "W", "Z"))))
  s$M <- with(s, .4 * X + .2 * X * W + .2 * X * W * Z + .8 * rnorm(400))
  s$Y <- .5 * s$M + .8 * rnorm(400)
  model <- pls_model(lapply(names(s), function(v) construct(v, v)), c(lapply(c("X", "W", "Z"), c, "M"), list(c("M", "Y"))),
                     lapply(three_way_terms(), function(t) replace(t, 3, "M")))
  text <- paste(vapply(run_analysis(s, model, list(bootstrap = 200))$findings, function(f) f$text, ""), collapse = " ")
  expect_match(text, "menurut dua moderator sekaligus")
  expect_false(grepl("tidak ditulis lagi", text))
})

test_that("F-28: moderator bernilai dua disertai slope pada kedua nilainya", {
  case <- three_way_case(400)
  case$data$z <- rep(c(rep(0, 9), 1), 40)
  constructs <- c(lapply(c("X", "W", "Y"), function(name) construct(name, paste0(tolower(name), 1:2))), list(construct("Z", "z")))
  model <- pls_model(constructs, lapply(c("X", "W", "Z"), c, "Y"), three_way_terms())
  fit <- estimate_pls(case$data, model)
  row <- fit$model$interactions[is_three_way(fit$model$interactions), ]
  scores <- as.data.frame(construct_scores(fit))
  exact <- stats::lm(Y ~ X * W * Z, scores)
  high <- max(scores$Z)
  slope <- sum(stats::coef(exact)[c("X", "X:W", "X:Z", "X:W:Z")] * c(1, 1, high, high))
  expect_match(actual_slopes_text(fit, row), paste0("W +1 SD, Z kelompok tinggi: ", number_text(slope)), fixed = TRUE)
})

test_that("F-28: sudut dinilai dari responden di dekatnya, bukan dari kuadrannya", {
  case <- three_way_case(400)
  set.seed(4)
  w <- rnorm(400)
  case$data[c("w1", "w2", "z1", "z2")] <- cbind(w, w, .8 * w + .6 * rnorm(400), .8 * w + .6 * rnorm(400)) + .1 * rnorm(1600)
  constructs <- lapply(c("X", "W", "Z", "Y"), function(name) construct(name, paste0(tolower(name), 1:2)))
  fit <- estimate_pls(case$data, pls_model(constructs, lapply(c("X", "W", "Z"), c, "Y"), three_way_terms()))
  row <- fit$model$interactions[is_three_way(fit$model$interactions), ]
  expect_match(judge_three_way_sample(fit, row)[[1]]$text, "ekstrapolasi")
})

test_that("FR-045: jembatan web dan skrip R memberi hasil yang sama", {
  skip_if_not_installed("jsonlite")
  read <- function(json) jsonlite::fromJSON(json, simplifyVector = FALSE)
  case <- three_way_case(120)
  model <- case$model
  terms <- unlist(lapply(three_way_terms(), function(part) c(part, "")[1:4]))
  started <- read(web_estimate(unlist(case$data, use.names = FALSE), names(case$data), model$item, model$constructs, unname(model$mode), lengths(model$indicators),
                               FALSE, c("X", "W", "Z"), rep("Y", 3), terms, list(bootstrap = 100)))
  expect_true(started$ok)
  for (job in seq_along(started$value$jobs)) web_store(job, web_job(job))
  web_result()
  shown <- read(web_present("data <- three_way_case(120)$data"))$value
  direct <- run_analysis(case$data, model, list(bootstrap = 100))
  table <- Filter(function(t) t$key == "slope_differences", shown$tables)[[1]]
  expect_equal(unlist(table$values[[2]]), direct$tables$slope_differences$estimate, tolerance = 1e-12)
  expect_length(shown$interactions[[4]]$lines, 4)
  expect_null(shown$interactions[[1]]$second)
  expect_match(shown$script, 'c("X", "W", "Y", "Z")', fixed = TRUE)
})

test_that("F-28: contoh kalimat interaksi dua arah menyebut rata-rata konstruk ketiganya", {
  case <- three_way_case(200)
  constructs <- lapply(c("X", "W", "Z", "Y"), function(name) construct(name, paste0(tolower(name), 1:2)))
  model <- pls_model(constructs, lapply(c("X", "W", "Z"), c, "Y"), three_way_terms())
  expect_equal(three_way_partners(model$interactions), list("Z", "W", "X", character(0)))
  path <- model$index$labels$paths
  text <- interaction_sentences(model, rep("positive", length(path)), rep("(b)", length(path)))
  expect_match(text[1], "secara positif pada rata-rata Z (b)", fixed = TRUE)
  expect_false(grepl("rata-rata", text[4]))
})

test_that("F-28: tanpa bootstrap atau dengan solusi tidak layak, hasil lainnya tetap tampil", {
  case <- three_way_case(200)
  constructs <- lapply(c("X", "W", "Z", "Y"), function(name) construct(name, paste0(tolower(name), 1:2)))
  model <- pls_model(constructs, lapply(c("X", "W", "Z"), c, "Y"), three_way_terms())
  for (consistent in c(FALSE, TRUE)) {
    result <- run_analysis(case$data, model, list(bootstrap = 0, consistent = consistent))
    expect_equal(nrow(result$tables$slope_differences), 6)
    expect_null(result$tables$slope_differences[["p_holm"]])
  }
  # PLSc dengan reliabilitas rendah: loading melampaui 1, bootstrap ditahan.
  set.seed(3)
  weak <- case$data
  weak$w2 <- weak$w1 * .05 + rnorm(200)
  weak$w1 <- weak$w1 + 3 * as.numeric(scale(weak$y1))
  result <- run_analysis(weak, model, list(bootstrap = 100, consistent = TRUE))
  expect_false(is_usable(estimate_pls(weak, model, consistent = TRUE)))
  expect_gt(length(result$findings), 0)
})
