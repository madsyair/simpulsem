# F-26 dan F-24: membandingkan model dengan BIC, Akaike weight, dan CVPAT.
reputation_rivals <- function() {
  base <- reputation()$model
  constructs <- lapply(base$constructs, function(name) construct(name, base$indicators[[name]], base$mode[[name]]))
  edges <- base$index$edges
  paths <- lapply(seq_len(nrow(edges)), function(k) base$constructs[edges[k, ]])
  drivers <- c("QUAL", "PERF", "CSOR", "ATTR")
  to <- function(target) lapply(drivers, c, target)
  list(Satu = base, Dua = pls_model(constructs, c(paths, to("CUSA"))), Tiga = pls_model(constructs, c(paths, to("CUSA"), to("CUSL"))))
}

example_rival <- function(model, paths = list(c("Quality", "Satisfaction"), c("Image", "Satisfaction"), c("Satisfaction", "Loyalty"), c("Image", "Loyalty"))) {
  pls_model(lapply(model$constructs, function(name) construct(name, model$indicators[[name]])), paths)
}

test_that("F-26: BIC dan Akaike weight sama dengan studi kasus SmartPLS 4", {
  models <- reputation_rivals()
  fits <- rival_fits(reputation()$data, models[-1], complete_settings(list()))
  table <- rival_summary(estimate_pls(reputation()$data, models[[1]]), fits, NULL, NULL, NULL)$bic
  table <- table[table$construct == "CUSL", ]
  expect_published(table$bic, c(-261.602, -261.603, -245.038))
  # CUSA: Hair dkk. (2026), PLS-SEM Using R, edisi 2, bab 6.
  table_cusa <- rival_summary(estimate_pls(reputation()$data, models[[1]]), fits, NULL, NULL, NULL)$bic
  table_cusa <- table_cusa[table_cusa$construct == "CUSA", ]
  expect_published(table_cusa$bic, c(-102.206, -93.965, -97.401))
  expect_published(table_cusa$weight, c(0.904, 0.015, 0.082))
  expect_lt(max(abs(100 * table$weight - c(49.98, 50.01, 0.01))), 0.02)
  expect_equal(table$predictors, c(3, 3, 7))
})

test_that("F-26: BIC sama dengan hitungan lm() atas skor, termasuk interaksi sebagai satu prediktor", {
  example <- example_survey(150)
  model <- pls_model(lapply(example$model$constructs, function(name) construct(name, example$model$indicators[[name]])),
                     list(c("Quality", "Satisfaction"), c("Image", "Satisfaction"), c("Satisfaction", "Loyalty")), list(c("Quality", "Image", "Satisfaction")))
  fit <- estimate_pls(example$data, model)
  scores <- as.data.frame(construct_scores(fit))
  ols <- lm(Satisfaction ~ Quality * Image, scores)
  expect_equal(bic_values(fit)[["Satisfaction"]], 150 * log(sum(residuals(ols)^2) / 150) + 4 * log(150), tolerance = 1e-8)
  # Selisihnya sama dengan selisih BIC() baku.
  small <- lm(Satisfaction ~ Quality + Image, scores)
  plain <- bic_values(estimate_pls(example$data, example$model))[["Satisfaction"]]
  expect_equal(bic_values(fit)[["Satisfaction"]] - plain, BIC(ols) - BIC(small), tolerance = 1e-8)
})

test_that("F-24: CVPAT di analisis sama dengan compare_predictions(), berapa pun intinya", {
  example <- example_survey(120)
  other <- example_rival(example$model)
  result <- run_analysis(example$data, example$model, list(bootstrap = 0, seed = 9), rivals = list(Lain = other))
  direct <- compare_predictions(estimate_pls(example$data, example$model), estimate_pls(example$data, other), seed = 9)
  near <- compare_predictions(estimate_pls(example$data, example$model), estimate_pls(example$data, other), seed = 9, from = "direct")
  expected <- rbind(direct, near)
  # Konstruk endogen di kedua model sama, urutannya mengikuti model utama.
  expect_equal(result$tables$rivals$from, rep(c("Konstruk eksogen", "Prediktor langsung"), each = 3))
  expect_equal(result$tables$rivals$loss_first, expected$loss_first, tolerance = 1e-12)
  expect_equal(result$tables$rivals$loss_second, expected$loss_second, tolerance = 1e-12)
  expect_equal(result$tables$rivals$p, expected$p, tolerance = 1e-12)
  both <- compare_models(example$data, list(Utama = example$model, Lain = other), list(bootstrap = 0, seed = 9), cores = 2)
  expect_equal(both$cvpat$p, expected$p, tolerance = 1e-12)
  expect_length(both$refused, 0)
})

test_that("F-24: prediksi dari prediktor langsung sama dengan hitungan tangan", {
  example <- example_survey(90)
  fit <- estimate_pls(example$data, example$model)
  fold <- rep(1:3, 30)
  found <- fold_errors(fit, fold, 2)
  train <- as.matrix(example$data[fold != 2, ])
  test <- as.matrix(example$data[fold == 2, ])
  part <- estimate_pls(example$data[fold != 2, ], example$model)
  z <- scale(test, colMeans(train), apply(train, 2, stats::sd))[, rownames(part$weights)]
  # Loyalty diprediksi dari skor Satisfaction yang teramati, bukan dari Satisfaction hasil prediksi.
  loyalty <- z %*% part$weights[, "Satisfaction"] * part$paths["Satisfaction", "Loyalty"]
  by_hand <- test[, "LOY1"] - (loyalty * part$loadings["LOY1", "Loyalty"] * stats::sd(train[, "LOY1"]) + mean(train[, "LOY1"]))
  expect_equal(unname(found$direct[, "LOY1"]), unname(by_hand[, 1]), tolerance = 1e-10)
  # Satisfaction tidak punya prediktor endogen, jadi kedua caranya sama.
  expect_equal(found$direct[, "SAT1"], found$pls[, "SAT1"], tolerance = 1e-12)
  expect_gt(max(abs(found$direct[, "LOY1"] - found$pls[, "LOY1"])), 0.01)
})

test_that("F-24: CVPAT dua model sejalan dengan kode penulisnya pada contohnya", {
  skip_on_cran()
  models <- reputation_rivals()
  fits <- lapply(models[c(1, 3)], function(model) estimate_pls(reputation()$data, model))
  found <- compare_predictions(fits[[1]], fits[[2]], from = "direct", seed = 42)
  found <- found[is.na(found$construct), ]
  # Kode ECONshare/CVPAT, rata-rata 10 benih: 0,6040 dan 0,6065 (harness/02-math/F-24.md).
  expect_lt(max(abs(c(found$loss_first, found$loss_second) - c(0.6040, 0.6065))), 0.01)
  expect_gt(found$p, 0.05)
  expect_lt(found$difference, 0)
})

test_that("F-26: model yang tidak sebanding ditolak dengan alasannya dalam kedua bahasa", {
  example <- example_survey(120)
  example$data$LOY1[1:5] <- NA
  settings <- list(bootstrap = 0, missing = "casewise")
  short <- pls_model(list(construct("Quality", paste0("QUA", 1:3)), construct("Satisfaction", paste0("SAT", 1:3))), list(c("Quality", "Satisfaction")))
  refused <- compare_models(example$data, list(Utama = example$model, Pendek = short), settings)$refused
  expect_match(refused$Pendek$id, "Respondennya berbeda")
  expect_match(refused$Pendek$en, "other respondents")
  reversed <- pls_model(list(construct("Quality", paste0("QUA", 1:3)), construct("Satisfaction", paste0("SAT", 1:3))), list(c("Satisfaction", "Quality")))
  result <- compare_models(example$data, list(Utama = example$model, Balik = reversed), list(bootstrap = 0))
  expect_match(result$refused$Balik$id, "Tidak ada konstruk tujuan")
  expect_null(result$cvpat)
  # Konstruk tujuan bernama sama tetapi indikatornya berbeda bukan tujuan yang sama.
  thin <- pls_model(list(construct("Quality", paste0("QUA", 1:3)), construct("Satisfaction", paste0("SAT", 1:2))), list(c("Quality", "Satisfaction")))
  expect_named(compare_models(example$data, list(Utama = example$model, Tipis = thin), list(bootstrap = 0))$refused, "Tipis")
  # BIC tetap ada bila hanya prediksinya yang tidak sebanding.
  partly <- run_analysis(example$data, example$model, list(bootstrap = 0), rivals = list(Pendek = short))
  expect_equal(partly$tables$bic$construct, rep("Satisfaction", 2))
  expect_match(paste(vapply(partly$findings, function(f) f$title, ""), collapse = " "), "Prediksi sebagian model tidak dibandingkan")
  expect_user_error(compare_models(example$data, list(example$model, short)), "dengan nama")
})

test_that("F-26: PLSc tidak menampilkan BIC", {
  example <- example_survey(200)
  result <- run_analysis(example$data, example$model, list(bootstrap = 0, consistent = TRUE), rivals = list(Lain = example_rival(example$model)))
  expect_null(result$tables$bic)
  expect_false("bic" %in% names(result$tables$r2))
  expect_match(paste(vapply(result$findings, function(f) f$title, ""), collapse = " "), "BIC tidak tersedia untuk PLSc")
})

test_that("FR-043 FR-047: hasil lewat jembatan web dan skrip R sama dengan run_analysis()", {
  skip_if_not_installed("jsonlite")
  read <- function(json) jsonlite::fromJSON(json, simplifyVector = FALSE)
  example <- example_survey(90)
  other <- example_rival(example$model)
  send <- function(model, run) {
    edges <- model$index$edges
    run(model$item, model$constructs, unname(model$mode), lengths(model$indicators), FALSE, model$constructs[edges[, 1]], model$constructs[edges[, 2]], NA)
  }
  expect_true(read(send(other, function(...) web_rival(1, "Lain", ...)))$ok)
  settings <- list(bootstrap = 100)
  started <- read(send(example$model, function(...) {
    web_estimate(unlist(example$data, use.names = FALSE), names(example$data), ..., settings, rivals = 1)
  }))
  expect_length(started$value$jobs, 11)
  for (job in 1:11) web_store(job, web_job(job))
  web_result()
  shown <- read(web_present("data <- example_survey(90)$data"))$value
  direct <- run_analysis(example$data, example$model, settings, rivals = list(Lain = other))
  table <- function(key) Filter(function(t) t$key == key, shown$tables)[[1]]
  expect_equal(unlist(table("bic")$values[[5]]), direct$tables$bic$bic, tolerance = 1e-12)
  expect_equal(unlist(table("rivals")$values[[8]]), direct$tables$rivals$p, tolerance = 1e-12)
  code <- sub("cores = max(1, parallel::detectCores() - 1)", "cores = 1", sub("library(simpulsem)", "", shown$script, fixed = TRUE), fixed = TRUE)
  code <- sub("# Cross-check.*", "", code)
  scope <- new.env(parent = environment(run_analysis))
  eval(parse(text = code), scope)
  expect_equal(scope$result$tables$bic, direct$tables$bic)
  expect_equal(scope$result$tables$rivals, direct$tables$rivals)
})

test_that("F-26, F-24: R2 = 1 dan model yang sama persis ditangani", {
  set.seed(6)
  data <- data.frame(X = rnorm(60), Z = rnorm(60))
  data$Y <- data$X + data$Z
  one <- function(paths) pls_model(lapply(names(data), function(v) construct(v, v)), paths)
  model <- one(list(c("X", "Y"), c("Z", "Y")))
  expect_true(is.na(bic_values(estimate_pls(data, model))))
  example <- example_survey(80)
  result <- run_analysis(example$data, example$model, list(bootstrap = 0), rivals = list(Kembar = example$model))
  text <- paste(vapply(result$findings, function(f) f$text, ""), collapse = " ")
  expect_match(text, "sama dengan prediksi")
  expect_false(grepl("NaN|Inf|p = \u2013", text))
})

test_that("F-26: nama tujuan yang berbeda hanya meniadakan BIC, bukan CVPAT", {
  example <- example_survey(80)
  blocks <- example$model$indicators
  make <- function(y, z) {
    pls_model(Map(construct, c("Quality", "Image", y, z), unname(blocks[c("Quality", "Image", "Satisfaction", "Loyalty")])),
              list(c("Quality", y), c("Image", y), c(y, z)))
  }
  result <- run_analysis(example$data, make("Satisfaction", "Loyalty"), list(bootstrap = 0), rivals = list(Lain = make("Puas", "Setia")))
  titles <- vapply(result$findings, function(f) f$title, "")
  expect_true("BIC sebagian model tidak dibandingkan" %in% titles)
  expect_false("Model yang tidak dapat dibandingkan" %in% titles)
  expect_gt(nrow(result$tables$rivals), 0)
})
