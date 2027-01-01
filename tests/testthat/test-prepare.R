# Skrip dan hasilnya ditulis oleh tests/js/prepare.test.mjs: skrip yang sama
# seperti yang diunduh pengguna harus memberi tabel yang sama di R.
test_that("FR-026, FR-027: skrip persiapan dari aplikasi memberi hasil yang sama di R", {
  script <- readLines(test_path("fixtures", "prepare-script.R"), encoding = "UTF-8")
  used <- c("code_text", "set_missing", "edit_cells", "add_rows", "drop_rows", "add_columns", "drop_columns", "rename_column", "set_type",
            "keep_rows", "drop_sparse", "reverse_score", "recode_values", "cut_groups", "compute_column", "split_choices", "append_rows", "join_columns", "move_column")
  expect_true(all(vapply(used, function(name) any(grepl(name, script, fixed = TRUE)), NA)))
  expected <- utils::read.csv(test_path("fixtures", "prepare-result.csv"), check.names = FALSE, na.strings = "", encoding = "UTF-8")
  for (name in c("data.csv", "data-2.csv", "data-3.csv")) {
    path <- normalizePath(test_path("fixtures", paste0("prepare-", name)), "/")
    script <- sub(encodeString(name, quote = "\""), encodeString(path, quote = "\""), script, fixed = TRUE)
  }
  scope <- new.env(parent = asNamespace("simpulsem"))
  eval(parse(text = script, encoding = "UTF-8"), scope)
  expect_identical(rownames(scope$data), as.character(expected$responden))
  expect_identical(names(scope$data), names(expected)[-1])
  for (name in names(scope$data)) {
    expect_equal(as.character(scope$data[[name]]), as.character(expected[[name]]), label = name,
                 tolerance = if (is.numeric(expected[[name]])) 1e-12)
  }
})

test_that("FR-026: responden ganda, nomor baris besar, dan responden baru", {
  data <- data.frame(a = c(1, 1, NA, NA, 2), b = c("x", "x", NA, NA, "x"))
  expect_identical(rownames(drop_duplicates(data, c("a", "b"))), c("1", "3", "4", "5"))
  more <- add_rows(data, 100000)
  expect_identical(rownames(more)[6], "100000")
  expect_identical(nrow(drop_rows(more, 100000)), 5L)
  expect_identical(edit_cells(more, 100000, "a", "3")$a[6], 3)
})

test_that("FR-026: masukan yang salah ditolak dengan alasan", {
  data <- data.frame(a = c(1, 9), b = c("x", "y"))
  expect_user_error(reverse_score(data, "a", 1, 5), "di luar skala")
  expect_user_error(code_text(data, "b", c(x = 1)), "belum punya angka")
  expect_user_error(set_type(data, "b", "number"), "tidak sesuai")
  expect_user_error(add_columns(data, "a", "number"), "sudah dipakai")
  expect_user_error(drop_columns(data, "z"), "tidak ada di data")
  expect_user_error(keep_rows(data, "a", "~", 1), "Operator")
  expect_user_error(compute_column(data, "median", "a", "m"), "Perhitungan")
  expect_identical(set_type(data, "a", "text")$a, c("1", "9"))
  expect_identical(set_type(data.frame(nik = c(3201234567890121, 0.5)), "nik", "text")$nik, c("3201234567890121", "0.5"))
  expect_identical(set_type(data.frame(d = "2027/1/3 08:00"), "d", "date")$d, "2027-01-03 08:00")
  expect_identical(set_type(data.frame(d = c("Ya", NA)), "d", "logical")$d, c("TRUE", NA))
})

test_that("FR-023: semua kolom file dibawa ke editor apa adanya", {
  file <- withr::local_tempfile(fileext = ".csv")
  writeLines(c("nama;x;puas", "Ani;1,5;Netral", "", "Budi;2;Setuju"), file)
  survey <- read_survey(file)
  expect_identical(vapply(survey$table, function(x) x$type, ""), c("text", "number", "text"))
  expect_identical(survey$table[[3]]$values, c("Netral", "Setuju"))
  expect_identical(survey$line, c(2L, 4L))
  expect_identical(survey$coded, "puas")
})

test_that("F-17 dan F-18: balik skor dan persentase kosong sama dengan hitungan tangan", {
  data <- data.frame(a = c(5, 1, NA), b = c(7, NA, NA))
  expect_equal(reverse_score(data, c("a", "b"), 1, 7)[c("a_r", "b_r")], data.frame(a_r = c(3, 7, NA), b_r = c(1, NA, NA)))
  # Kosong 0%, 50%, dan 100%; tepat di batas tidak dihapus.
  expect_equal(drop_sparse(data, c("a", "b"), 50), data[1:2, ])
})
