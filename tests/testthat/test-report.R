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
  expect_equal(status_of(interpret_pls(weak), "sangat rendah"), "bad")
  weak$loadings["KUA1", "Kualitas"] <- 0.6
  expect_equal(status_of(interpret_pls(weak), "0,708"), "warn")
  weak$reliability["Citra", ] <- c(0.5, 0.5, 0.5, 0.4)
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
  expect_equal(status_of(result$findings, "belum didukung"), "warn")
  text <- vapply(result$findings, function(f) f$text, "")
  expect_true(any(grepl("bukan bukti bahwa pengaruhnya nol", text)))
  expect_equal(status_of(result$findings, "Konstruk formatif"), "info")
})

test_that("FR-011: laporan aman dari HTML dan memuat metode", {
  example <- example_survey(60)
  constructs <- lapply(example$model$constructs, function(name) {
    construct(sub("Citra", "<b>&\"Citra", name), example$model$indicators[[name]])
  })
  model <- pls_model(constructs, list(c("Kualitas", "Kepuasan"), c("<b>&\"Citra", "Kepuasan"), c("Kepuasan", "Loyalitas")))
  result <- run_analysis(example$data, model, list(bootstrap = 100, seed = 77))
  expect_false(grepl("<b>&\"Citra", result$report, fixed = TRUE))
  expect_match(result$report, "&lt;b&gt;&amp;&quot;Citra", fixed = TRUE)
  expect_match(result$report, "100 sampel bootstrap; interval persentil 95%; benih acak 77", fixed = TRUE)
})

test_that("FR-011: skrip R mengulang hasil yang sama", {
  example <- example_survey(60)
  result <- run_analysis(example$data, example$model, list(bootstrap = 100))
  folder <- withr::local_tempdir()
  withr::local_dir(folder)
  utils::write.csv(example$data, "data.csv", row.names = FALSE)
  lines <- strsplit(result$script, "\n")[[1]]
  scope <- new.env(parent = asNamespace("jalurpls"))
  eval(parse(text = lines[!grepl("^library", lines)]), scope)
  expect_equal(scope$hasil$tables, result$tables)
})

test_that("FR-011: pengaturan yang salah ditolak", {
  example <- example_survey(60)
  expect_user_error(run_analysis(example$data, example$model, list(lain = 1)), "tidak dikenal")
  expect_user_error(run_analysis(example$data, example$model, list(scheme = "x")), "Skema")
  without <- run_analysis(example$data, example$model, list(bootstrap = 0, predict = FALSE))
  expect_null(without$tables$prediction)
  expect_equal(status_of(without$findings, "Signifikansi"), "info")
})
