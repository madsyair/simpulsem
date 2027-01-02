# Data tanpa lisensi terbuka tidak boleh ikut tersebar lewat hasil hitungan laporan (DATA.md).
# Atribut ikut diperiksa: galat prediksi per responden pernah tersimpan di sana.

per_respondent <- function(x, path = "h", rows = 300) {
  found <- character()
  if (is.atomic(x) && NROW(x) >= rows) found <- path
  if (is.environment(x) || is.function(x)) found <- paste(path, "bukan data biasa")
  hidden <- attributes(x)
  for (name in setdiff(names(hidden), c("names", "row.names", "class", "dim"))) found <- c(found, per_respondent(hidden[[name]], paste0(path, "@", name), rows))
  if (is.list(x)) for (i in seq_along(x)) found <- c(found, per_respondent(unclass(x)[[i]], paste0(path, "$", names(x)[i]), rows))
  found
}

test_that("hasil.rds tidak memuat angka per responden, termasuk di atribut", {
  file <- test_path("../../laporan/data/hasil.rds")
  skip_if_not(file.exists(file), "laporan tidak ikut dalam paket")
  expect_identical(per_respondent(readRDS(file)), character())
})

test_that("pemeriksanya menemukan matriks yang disembunyikan di atribut", {
  table <- structure(data.frame(a = 1), losses = list(pls = matrix(0, 344, 10)))
  expect_identical(per_respondent(list(t = table)), "h$t@losses$pls")
})
