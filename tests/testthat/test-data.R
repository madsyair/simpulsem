# FR-001
write_csv <- function(...) {
  file <- tempfile(fileext = ".csv")
  writeLines(c(...), file, useBytes = TRUE)
  file
}

test_that("FR-001: pemisah dan desimal Indonesia maupun Inggris terbaca", {
  semicolon <- read_survey(write_csv("x;y;kota", "1,5;2;Solo", "2,5;-99;Tegal"), -99)
  expect_equal(semicolon$data, data.frame(x = c(1.5, 2.5), y = c(2, NA)))
  expect_equal(semicolon$ignored, data.frame(column = "kota", row = 2L, example = "Solo"))
  expect_equal(semicolon$n_missing, 1)
  comma <- read_survey(write_csv("\ufeffx,y", "1.5,2", "2.5,"))
  expect_equal(comma$data, data.frame(x = c(1.5, 2.5), y = c(2, NA)))
})

test_that("FR-001: berkas bermasalah ditolak dengan alasan", {
  expect_user_error(read_survey(write_csv("x,y")), "satu baris data")
  expect_user_error(read_survey(write_csv("x,x", "1,2")), "ganda")
  expect_user_error(read_survey(write_csv("x,y", "a,b")), "kolom angka")
  expect_user_error(read_survey(write_csv("x,", "1,2")), "tidak punya nama")
})

test_that("FR-003: nilai kosong ditangani sesuai pilihan dan dilaporkan", {
  example <- example_survey(60)
  example$data$QUA1[1:5] <- NA
  mean_fit <- estimate_pls(example$data, example$model)
  expect_equal(mean_fit$sample[1:3], list(n_total = 60L, n_used = 60L, n_missing = 5L))
  expect_equal(mean_fit$sample$missing_share[["QUA1"]], 5 / 60)
  casewise <- estimate_pls(example$data, example$model, missing = "casewise")
  expect_equal(casewise$n, 55L)
  complete <- estimate_pls(example$data[-(1:5), ], example$model)
  expect_equal(casewise$paths, complete$paths)
})

test_that("FR-003: data yang tidak dapat dihitung ditolak", {
  example <- example_survey(60)
  expect_user_error(estimate_pls(example$data[1:9, ], example$model), "9 responden")
  constant <- replace(example$data, "QUA1", 3)
  expect_user_error(estimate_pls(constant, example$model), "\"QUA1\"")
  empty <- replace(example$data, "QUA1", NA_real_)
  expect_user_error(estimate_pls(empty, example$model), "tanpa nilai")
  expect_user_error(estimate_pls(example$data[-1], example$model), "tidak ada di data")
  text <- replace(example$data, "QUA1", "a")
  expect_user_error(estimate_pls(text, example$model), "berupa angka")
  twin <- example$data
  twin$QUA2 <- twin$QUA1
  formative <- example$model
  formative$mode["Quality"] <- "formative"
  expect_user_error(estimate_pls(twin, formative), "multikolinearitas")
})

test_that("FR-001: pengodean huruf dan pemisah berlebih tidak menggeser kolom", {
  file <- tempfile()
  writeBin(iconv("nama;x\ncaf\u00e9;1\nb;2", "UTF-8", "CP1252", toRaw = TRUE)[[1]], file)
  expect_equal(read_survey(file)$data$x, c(1, 2))
  writeBin(c(as.raw(c(0xff, 0xfe)), iconv("x\ty\n1\t2\n3\t4", "UTF-8", "UTF-16LE", toRaw = TRUE)[[1]]), file)
  expect_equal(read_survey(file)$data, data.frame(x = c(1, 3), y = c(2, 4)))
  expect_equal(read_survey(write_csv("x;y;", "1;2;", "3;4;"))$data, data.frame(x = c(1, 3), y = c(2, 4)))
  expect_equal(read_survey(write_csv("x;y", "1;2;", "3;4;"))$data, data.frame(x = c(1, 3), y = c(2, 4)))
  expect_user_error(read_survey(write_csv("x;y", "1;2;9", "3;4")), "Baris 2")
  expect_equal(read_survey(write_csv("\"Saya puas, sekali\",y", "1,2", "\"3\",4"))$data[[1]], c(1, 3))
  writeBin(as.raw(c(0x50, 0x4b, 3, 4)), file)
  expect_user_error(read_survey(file), "file Excel")
})

test_that("FR-001: jawaban Likert dikodekan hanya bila skalanya jelas", {
  full <- read_survey(write_csv("a,b", "Setuju,Tidak setuju", "Netral,", "sangat setuju,Sangat Tidak Setuju"))
  expect_equal(full$data, data.frame(a = c(4, 3, 5), b = c(2, NA, 1)))
  expect_equal(full$coded, c("a", "b"))
  expect_user_error(read_survey(write_csv("a", "Setuju", "Tidak setuju")), "Setuju = 4")
  mixed <- read_survey(write_csv("a,b", "4,1", "Setuju,2"))
  expect_equal(mixed$ignored, data.frame(column = "a", row = 3L, example = "Setuju"))
})

test_that("FR-001: kode kosong diterima dengan berbagai pemisah dan dugaan kode ditawarkan", {
  expect_equal(parse_codes("-99; -98"), c(-99, -98))
  expect_equal(parse_codes("\u221299 98,97"), c(-99, 98, 97))
  expect_user_error(parse_codes("-99; kosong"), "kosong")
  expect_equal(suspect_codes(data.frame(a = c(1, 5, -99), b = c(2, 3, 99))), c(-99, 99))
  expect_length(suspect_codes(data.frame(umur = c(17, 66, 99))), 0)
})

test_that("R15 R18: pemisah ribuan dikenali dan skala tujuh tingkat tidak ditebak", {
  expect_equal(read_survey(write_csv("x;y", "750;1,5", "1.500;2", "12.250;3"))$data$x, c(750, 1500, 12250))
  expect_equal(read_survey(write_csv("x;y", "1.5;2", "2.25;3"))$data$x, c(1.5, 2.25))
  seven <- write_csv("a,b,c", "Agree,Slightly agree,1", "Neutral,Agree,2")
  expect_equal(names(read_survey(seven)$data), "c")
})

test_that("N18: jawaban teks yang tidak dikenal ditunjuk dan dapat diberi angka", {
  file <- write_csv(
    "Timestamp,q1,q2,q3", "1/2/2026 10:00,STS,TS,S", "1/2/2026 10:05,TS,STS,Setju", "1/2/2026 10:07,S,S,TS", "1/2/2026 10:09,S,TS,STS"
  )
  expect_user_error(read_survey(file), "Baris 3 kolom \"q3\" berisi \"Setju\"")
  open <- parse_survey(file)$answers
  expect_setequal(open$text, c("STS", "TS", "S", "Setju"))
  coded <- read_survey(file, answer_codes = c(STS = 1, TS = 2, S = 4, Setju = 4))
  expect_equal(coded$data$q3, c(4, 4, 2, 1))
  expect_equal(coded$ignored$column, "Timestamp")
  typo <- write_csv("a,b,c", "Setuju,Netral,Setju", "Tidak setuju,Setuju,Netral", "Netral,Setuju,Setuju")
  expect_equal(parse_survey(typo)$answers$code[parse_survey(typo)$answers$text == "Netral"], 3)
})

test_that("T1 T2 T4: jawaban pilihan pengguna melengkapi pengenalan otomatis; desimal titik tidak dikira ribuan", {
  expect_null(answer_codes(NA, NA))
  mixed <- write_csv("a1,a2,b1,b2,b3", "Setuju,Netral,STS,TS,S", "Tidak setuju,Setuju,TS,S,STS", "Netral,Netral,S,STS,TS")
  expect_named(read_survey(mixed)$data, c("a1", "a2"))
  coded <- read_survey(mixed, answer_codes = c(STS = 1, TS = 2, S = 3))
  expect_named(coded$data, c("a1", "a2", "b1", "b2", "b3"))
  expect_equal(coded$data$a1, c(4, 2, 3))
  decimals <- read_survey(write_csv("x;y", "3.333;0.5", "4;1", "3.667;2"))
  expect_equal(decimals$data$x, c(3.333, 4, 3.667))
  expect_equal(read_survey(write_csv("x;y", "750;1,5", "1.500;2", "2.250;3"))$thousands, "x")
})

test_that("K2: nomor baris di pesan mengikuti file asal walau ada baris kosong", {
  file <- tempfile()
  writeLines(c("a,b", "1,2", "", "1,2,3"), file)
  expect_user_error(parse_survey(file), "Baris 4")
})
