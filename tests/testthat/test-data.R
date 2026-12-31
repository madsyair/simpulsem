# FR-001
write_csv <- function(...) {
  file <- tempfile(fileext = ".csv")
  writeLines(c(...), file, useBytes = TRUE)
  file
}

test_that("FR-001: pemisah dan desimal Indonesia maupun Inggris terbaca", {
  semicolon <- read_survey(write_csv("x;y;kota", "1,5;2;Solo", "2,5;-99;Tegal"), -99)
  expect_equal(semicolon$data, data.frame(x = c(1.5, 2.5), y = c(2, NA)))
  expect_equal(semicolon$ignored, "kota")
  comma <- read_survey(write_csv("\ufeffx,y", "1.5,2", "2.5,"))
  expect_equal(comma$data, data.frame(x = c(1.5, 2.5), y = c(2, NA)))
})

test_that("FR-001: berkas bermasalah ditolak dengan alasan", {
  expect_user_error(read_survey(write_csv("x,y")), "satu baris data")
  expect_user_error(read_survey(write_csv("x,x", "1,2")), "ganda")
  expect_user_error(read_survey(write_csv("x,y", "a,b")), "kolom angka")
  expect_user_error(read_survey(write_csv("x,", "1,2")), "tanpa nama")
})

test_that("FR-003: nilai kosong ditangani sesuai pilihan dan dilaporkan", {
  example <- example_survey(60)
  example$data$KUA1[1:5] <- NA
  mean_fit <- estimate_pls(example$data, example$model)
  expect_equal(mean_fit$sample, list(n_total = 60L, n_used = 60L, n_missing = 5L))
  casewise <- estimate_pls(example$data, example$model, missing = "casewise")
  expect_equal(casewise$n, 55L)
  complete <- estimate_pls(example$data[-(1:5), ], example$model)
  expect_equal(casewise$paths, complete$paths)
})

test_that("FR-003: data yang tidak dapat dihitung ditolak", {
  example <- example_survey(60)
  expect_user_error(estimate_pls(example$data[1:9, ], example$model), "9 responden")
  constant <- replace(example$data, "KUA1", 3)
  expect_user_error(estimate_pls(constant, example$model), "\"KUA1\"")
  empty <- replace(example$data, "KUA1", NA_real_)
  expect_user_error(estimate_pls(empty, example$model), "tanpa nilai")
  expect_user_error(estimate_pls(example$data[-1], example$model), "tidak ada di data")
  text <- replace(example$data, "KUA1", "a")
  expect_user_error(estimate_pls(text, example$model), "berupa angka")
  twin <- example$data
  twin$KUA2 <- twin$KUA1
  formative <- example$model
  formative$mode["Kualitas"] <- "formative"
  expect_user_error(estimate_pls(twin, formative), "kolinear")
})
