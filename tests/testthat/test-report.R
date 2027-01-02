# FR-010 FR-011
status_of <- function(findings, title) {
  match <- Filter(function(f) grepl(title, f$title), findings)
  if (length(match)) match[[1]]$status else NA
}

test_that("FR-010: penilaian mengikuti ambang", {
  fit <- example_fit(250)
  expect_equal(status_of(interpret_pls(fit), "diskriminan"), "ok")
  weak <- fit
  weak$loadings["QUA1", "Quality"] <- 0.3
  expect_equal(status_of(interpret_pls(weak), "hampir tidak mengukur"), "bad")
  weak$loadings["QUA1", "Quality"] <- 0.6
  expect_equal(status_of(interpret_pls(weak), "kurang kuat"), "warn")
  weak$reliability["Image", ] <- c(0.65, 0.65, 0.65, 0.4)
  expect_equal(status_of(interpret_pls(weak), "Reliabilitas rendah"), "warn")
  expect_equal(status_of(interpret_pls(weak), "Validitas konvergen belum"), "warn")
  weak$converged <- FALSE
  expect_equal(status_of(interpret_pls(weak), "tidak konvergen"), "bad")
  weak <- fit
  weak$vif["Image", "Satisfaction"] <- 6
  expect_equal(status_of(interpret_pls(weak), "antarprediktor"), "bad")
  weak$r2[] <- 1.2
  expect_equal(status_of(interpret_pls(weak), "Solusi"), "bad")
})

test_that("FR-010: jalur tidak pasti tidak disebut nol", {
  case <- reputation()
  result <- run_analysis(case$data, case$model, list(bootstrap = 200))
  expect_equal(status_of(result$findings, "tidak signifikan"), "info")
  text <- vapply(result$findings, function(f) f$text, "")
  expect_true(any(grepl("bukan bukti bahwa hubungannya nol", text)))
  expect_equal(status_of(result$findings, "Konstruk formatif$"), "info")
})

test_that("FR-010: solusi PLSc tidak sah dihentikan sebelum ditafsirkan", {
  fit <- example_fit(250, consistent = TRUE)
  expect_equal(inadmissible_reasons(fit), character(0))
  fit$correlation["Image", "Satisfaction"] <- fit$correlation["Satisfaction", "Image"] <- -0.9
  expect_match(inadmissible_reasons(fit), "positive definite", all = FALSE)
  findings <- interpret_pls(fit)
  expect_length(findings, 1)
  expect_equal(findings[[1]]$status, "bad")
})

test_that("FR-010: pengukuran bermasalah menahan jawaban jalur", {
  example <- example_survey(200)
  example$data$QUA3 <- 8 - example$data$QUA3
  result <- run_analysis(example$data, example$model, list(bootstrap = 100))
  expect_equal(status_of(result$findings, "reverse"), "bad")
  expect_equal(status_of(result$findings, "Perbaiki model pengukuran"), "bad")
  expect_true(all(result$answers$code == "hold"))
  expect_length(result$sentences, 0)
})

test_that("FR-010: HTMT, mediasi, dan prediksi memakai aturan yang benar", {
  fit <- example_fit(250)
  bootstrap <- bootstrap_pls(fit, 200)
  expect_equal(status_of(judge_htmt(fit, bootstrap), "diskriminan memadai"), "ok")
  bootstrap$tables$htmt$upper[1] <- 0.93
  expect_equal(status_of(judge_htmt(fit, bootstrap), "belum meyakinkan"), "warn")

  model <- pls_model(
    lapply(list(c("A", "QUA"), c("M", "SAT"), c("Y", "LOY")), function(x) construct(x[1], paste0(x[2], 1:3))),
    list(c("A", "M"), c("M", "Y"), c("A", "Y"))
  )
  mediated <- estimate_pls(example_survey(250)$data, model)
  draws <- bootstrap_pls(mediated, 200)
  direct <- draws$tables$paths$parameter == "A -> Y"
  set <- function(lower, upper, estimate) {
    draws$tables$paths[direct, c("lower", "upper", "estimate")] <- c(lower, upper, estimate)
    mediation_types(mediated, draws)
  }
  expect_equal(set(-0.1, 0.2, 0.1), "full")
  expect_equal(set(0.1, 0.3, 0.2), "complementary")
  expect_equal(set(-0.3, -0.1, -0.2), "competitive")

  prediction <- data.frame(construct = c("X", "X", "Z"), q2_predict = c(0.1, -0.1, -0.2),
                           rmse_pls = c(1, 1, 1), rmse_lm = c(2, 2, 2))
  expect_match(judge_prediction(fit, prediction)[[1]]$text, "\"X\": sedang .*0,10 sampai 0,10.*\"Z\": tidak ada")
})

test_that("FR-010: data kosong dan ukuran sampel", {
  example <- example_survey(250)
  example$data$QUA1[1:50] <- NA
  result <- run_analysis(example$data, example$model, list(bootstrap = 0))
  expect_equal(status_of(result$findings, "missing value"), "warn")
  sample <- judge_sample(example_fit(250), 0.95)[[1]]$text
  # (1,960 + 0,842) / sqrt(250) = 0,177
  expect_match(sample, "0,177", fixed = TRUE)
})

test_that("FR-011: skrip R mengulang hasil yang sama, termasuk kode kosong", {
  example <- example_survey(60)
  example$data$QUA1[3] <- -99
  withr::local_dir(withr::local_tempdir())
  utils::write.csv(example$data, "data.csv", row.names = FALSE)
  survey <- read_survey("data.csv", "-99")
  settings <- complete_settings(list(bootstrap = 100))
  direct <- run_analysis(survey$data, example$model, settings)
  preparation <- "data <- utils::read.csv(\"data.csv\")\ndata <- set_missing(data, -99)"
  script <- gsub("cores = max(1, parallel::detectCores() - 1)", "cores = 1", report_script(example$model, settings, preparation), fixed = TRUE)
  lines <- grep("^library|^crosscheck", strsplit(script, "\n")[[1]], value = TRUE, invert = TRUE)
  scope <- new.env(parent = asNamespace("simpulsem"))
  eval(parse(text = lines), scope)
  expect_equal(scope$result$tables, direct$tables)
})

test_that("FR-011: pengaturan yang salah ditolak", {
  example <- example_survey(60)
  expect_user_error(run_analysis(example$data, example$model, list(lain = 1)), "tidak dikenal")
  expect_user_error(run_analysis(example$data, example$model, list(scheme = "x")), "Weighting")
  without <- run_analysis(example$data, example$model, list(bootstrap = 0))
  expect_equal(status_of(without$findings, "Signifikansi"), "info")
  expect_true(all(without$answers$code == "untested"))
})

test_that("P11: setiap temuan yang menunjuk tabel punya tanda di tabel itu", {
  case <- reputation()
  result <- run_analysis(case$data, case$model, list(bootstrap = 200))
  for (f in Filter(function(f) f$status == "bad" && !is.null(f$table), result$findings)) {
    expect_true("bad" %in% unlist(result$statuses[[f$table]]), label = f$title)
  }
  fit <- estimate_pls(case$data, case$model)
  expect_equal(unname(vif_status(c(2, 3, 5, NA))), c("", "warn", "bad", ""))
  expect_equal(htmt_status(c(0.8, 0.8, 0.86, 0.91), c(0.85, 0.92, 0.88, 0.95)), c("", "warn", "warn", "bad"))
  expect_true(all(cell_statuses(fit)$indicators$loading[1:21] == ""))
})

test_that("N3 N4: prediktor yang tumpang tindih menahan jalur dan mediasi", {
  fit <- example_fit(250)
  bootstrap <- bootstrap_pls(fit, 200)
  fit$vif["Image", "Satisfaction"] <- 6
  findings <- interpret_pls(fit, bootstrap)
  expect_true(is.na(status_of(findings, "Jalur yang signifikan")))
  expect_true(is.na(status_of(findings, "Mediasi")))
  expect_true(is.na(status_of(findings, "Perbaiki")))
})

test_that("U4: responden kosong dan casewise deletion dilaporkan apa adanya", {
  example <- example_survey(100)
  example$data[1:3, ] <- NA
  example$data$QUA1[4:20] <- NA
  mean_fit <- estimate_pls(example$data, example$model)
  expect_equal(mean_fit$sample$n_used, 97)
  casewise <- estimate_pls(example$data, example$model, missing = "casewise")
  expect_match(judge_missing(casewise)[[1]]$text, "20 dari 100")
})

test_that("nama yang dirancang jahat tetap teks biasa di laporan Quarto", {
  expect_identical(markdown("a\n\n# b"), "a # b")
  text <- markdown("`r system('x')` <script> {{< env HOME >}} [a](b) $x$")
  expect_false(grepl("(?<!\\\\)[`<>{}\\[\\]$]", text, perl = TRUE))
})
