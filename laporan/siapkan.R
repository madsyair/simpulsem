# Alat bantu laporan: angka dari hasil.rds, kode dari sumbernya, tabel untuk PDF dan Word.
if (!l10n_info()[["UTF-8"]]) invisible(Sys.setlocale("LC_CTYPE", "C.UTF-8"))
h <- readRDS("data/hasil.rds")
t1 <- h$utama$tables
waktu <- jsonlite::fromJSON("data/waktu.json") # detik menghitung di browser, dari potret.mjs
knitr::opts_chunk$set(echo = FALSE, message = FALSE, warning = FALSE)
options(OutDec = ",", knitr.kable.NA = "")

# Angka dengan koma desimal. ang(0.4304) -> "0,430"
ang <- function(x, digit = 3) {
  s <- formatC(x, digits = digit, format = "f", decimal.mark = ",", big.mark = ".")
  s[is.na(x)] <- "–"
  sub("^-", "\u2212", s)
}
# Isi fungsi diambil dari file sumber, jadi kode di laporan selalu sama dengan aplikasi.
sumber_fungsi <- function(file, nama) {
  baris <- readLines(file.path("..", file), encoding = "UTF-8")
  awal <- grep(paste0("^", nama, " <- function"), baris)
  if (length(awal) != 1) stop("Fungsi ", nama, " tidak ditemukan tepat sekali di ", file)
  akhir <- awal
  while (inherits(try(parse(text = baris[awal:akhir]), silent = TRUE), "try-error")) akhir <- akhir + 1
  baris[awal:akhir]
}
# Mencetak fungsi beserta lokasinya. Pemakaian: `kode("R/groups.R", "permutation_draw")` di chunk results='asis'.
kode <- function(file, nama, baris = NULL) {
  isi <- sumber_fungsi(file, nama)
  if (!is.null(baris)) { stopifnot(max(baris) <= length(isi)); isi <- isi[baris] }
  cat("\n```{=latex}\n\\needspace{7\\baselineskip}\n```\n\n**", "`", file, "`, fungsi `", nama, "()`**\n\n```r\n", paste(isi, collapse = "\n"), "\n```\n\n", sep = "")
}
# Tabel: kolom numerik dibulatkan, nama kolom diganti.
tabel <- function(x, kolom = names(x), digit = 3, caption = NULL) {
  bulat <- vapply(x, function(v) is.integer(v) || (is.numeric(v) && all(v == round(v), na.rm = TRUE) && any(abs(v) > 1, na.rm = TRUE)), NA)
  rata <- ifelse(vapply(x, is.numeric, NA), "r", "l")
  panah <- function(v) gsub("->", "→", gsub("<->", "–", as.character(v), fixed = TRUE), fixed = TRUE)
  x[] <- lapply(seq_along(x), function(j) if (!is.numeric(x[[j]])) panah(x[[j]]) else if (bulat[j]) ang(x[[j]], 0) else ang(x[[j]], digit))
  knitr::kable(x, format = "pipe", col.names = kolom, align = rata, row.names = FALSE, caption = caption)
}
persen <- function(x, digit = 1) paste0(ang(100 * x, digit), "%")
