# FR-010 FR-011
status_of <- function(findings, title) {
  match <- Filter(function(f) grepl(title, f$title), findings)
  if (length(match)) match[[1]]$status else NA
}

test_that("FR-010: penilaian mengikuti ambang", {
  fit <- example_fit(250)
  expect_equal(status_of(interpret_pls(fit), "diskriminan"), "ok")
  weak <- fit
  weak$loadings["KUA1", "Kualitas"] <- 0.3
  expect_equal(status_of(interpret_pls(weak), "hampir tidak mengukur"), "bad")
  weak$loadings["KUA1", "Kualitas"] <- 0.6
  expect_equal(status_of(interpret_pls(weak), "kurang kuat"), "warn")
  weak$reliability["Citra", ] <- c(0.65, 0.65, 0.65, 0.4)
  expect_equal(status_of(interpret_pls(weak), "Reliabilitas rendah"), "warn")
  expect_equal(status_of(interpret_pls(weak), "konvergen belum"), "warn")
  weak$converged <- FALSE
  expect_equal(status_of(interpret_pls(weak), "tidak konvergen"), "bad")
  weak <- fit
  weak$vif["Citra", "Kepuasan"] <- 6
  expect_equal(status_of(interpret_pls(weak), "Prediktor"), "bad")
  weak$r2[] <- 1.2
  expect_equal(status_of(interpret_pls(weak), "Solusi"), "bad")
})

test_that("FR-010: jalur tidak pasti tidak disebut nol", {
  case <- reputation()
  result <- run_analysis(case$data, case$model, list(bootstrap = 200))
  expect_equal(status_of(result$findings, "belum didukung"), "info")
  text <- vapply(result$findings, function(f) f$text, "")
  expect_true(any(grepl("bukan bukti bahwa hubungannya nol", text)))
  expect_equal(status_of(result$findings, "Konstruk formatif$"), "info")
})

test_that("FR-010: solusi PLSc tidak sah dihentikan sebelum ditafsirkan", {
  fit <- example_fit(250, consistent = TRUE)
  expect_equal(inadmissible_reasons(fit), character(0))
  fit$correlation["Citra", "Kepuasan"] <- fit$correlation["Kepuasan", "Citra"] <- -0.9
  expect_match(inadmissible_reasons(fit), "definit positif", all = FALSE)
  findings <- interpret_pls(fit)
  expect_length(findings, 1)
  expect_equal(findings[[1]]$status, "bad")
})

test_that("FR-010: pengukuran bermasalah menahan jawaban jalur", {
  example <- example_survey(200)
  example$data$KUA3 <- 8 - example$data$KUA3
  result <- run_analysis(example$data, example$model, list(bootstrap = 100))
  expect_equal(status_of(result$findings, "terbalik"), "bad")
  expect_equal(status_of(result$findings, "Benahi pengukuran"), "bad")
  expect_true(all(result$answers$verdict == "Tahan dulu"))
  expect_length(result$sentences, 0)
})

test_that("FR-010: HTMT, mediasi, dan prediksi memakai aturan yang benar", {
  fit <- example_fit(250)
  bootstrap <- bootstrap_pls(fit, 200)
  expect_equal(status_of(judge_htmt(fit, bootstrap), "diskriminan memadai"), "ok")
  bootstrap$tables$htmt$upper[1] <- 0.93
  expect_equal(status_of(judge_htmt(fit, bootstrap), "belum meyakinkan"), "warn")

  model <- pls_model(
    lapply(list(c("A", "KUA"), c("M", "PUAS"), c("Y", "LOY")), function(x) construct(x[1], paste0(x[2], 1:3))),
    list(c("A", "M"), c("M", "Y"), c("A", "Y"))
  )
  mediated <- estimate_pls(example_survey(250)$data, model)
  draws <- bootstrap_pls(mediated, 200)
  direct <- draws$tables$paths$parameter == "A -> Y"
  set <- function(lower, upper, estimate) {
    draws$tables$paths[direct, c("lower", "upper", "estimate")] <- c(lower, upper, estimate)
    mediation_types(mediated, draws)
  }
  expect_match(set(-0.1, 0.2, 0.1), "hanya tidak langsung")
  expect_match(set(0.1, 0.3, 0.2), "komplementer")
  expect_match(set(-0.3, -0.1, -0.2), "kompetitif")

  prediction <- data.frame(construct = c("X", "X", "Z"), q2_predict = c(0.1, -0.1, -0.2),
                           rmse_pls = c(1, 1, 1), rmse_lm = c(2, 2, 2))
  expect_match(judge_prediction(fit, prediction)[[1]]$text, "\"X\": sedang; \"Z\": tidak ada", fixed = TRUE)
})

test_that("FR-010: data kosong dan ukuran sampel", {
  example <- example_survey(250)
  example$data$KUA1[1:50] <- NA
  result <- run_analysis(example$data, example$model, list(bootstrap = 0))
  expect_equal(status_of(result$findings, "jawaban kosong"), "warn")
  sample <- judge_sample(example_fit(250), 0.95)[[1]]$text
  # (1,960 + 0,842) / sqrt(250) = 0,177
  expect_match(sample, "0,177", fixed = TRUE)
})

test_that("FR-011: skrip R mengulang hasil yang sama, termasuk kode kosong", {
  example <- example_survey(60)
  example$data$KUA1[3] <- -99
  withr::local_dir(withr::local_tempdir())
  utils::write.csv(example$data, "data.csv", row.names = FALSE)
  survey <- read_survey("data.csv", "-99")
  settings <- complete_settings(list(bootstrap = 100))
  direct <- run_analysis(survey$data, example$model, settings)
  script <- gsub("cores = max(1, parallel::detectCores() - 1)", "cores = 1", report_script(example$model, settings, "-99"), fixed = TRUE)
  lines <- grep("^library|^crosscheck", strsplit(script, "\n")[[1]], value = TRUE, invert = TRUE)
  scope <- new.env(parent = asNamespace("simpulsem"))
  eval(parse(text = lines), scope)
  expect_equal(scope$hasil$tables, direct$tables)
})

test_that("FR-011: pengaturan yang salah ditolak", {
  example <- example_survey(60)
  expect_user_error(run_analysis(example$data, example$model, list(lain = 1)), "tidak dikenal")
  expect_user_error(run_analysis(example$data, example$model, list(scheme = "x")), "Skema")
  without <- run_analysis(example$data, example$model, list(bootstrap = 0))
  expect_equal(status_of(without$findings, "Ketepatan"), "info")
  expect_true(all(without$answers$verdict == "Belum diuji"))
})
