#' Bahasa pesan dan hasil / Language of messages and results
#'
#' Bawaannya bahasa Inggris. Istilah teknis yang padanan Indonesianya belum
#' umum, seperti *loading* dan *path coefficient*, tetap memakai istilah asli.
#'
#' @param language `"en"` atau `"id"`. Bila kosong, bahasa tidak diubah.
#' @return Bahasa yang berlaku, tanpa dicetak.
#' @examples
#' set_language("id")
#' set_language("en")
#' @export
set_language <- function(language = NULL) {
  if (!is.null(language)) options(simpulsem.language = match.arg(language, c("en", "id")))
  invisible(current_language())
}

current_language <- function() getOption("simpulsem.language", "en")

# Kedua bahasa ditulis berdampingan di tempat teks dipakai, sehingga tidak ada
# kamus terpisah yang dapat tertinggal. Argumen lain mengisi pola sprintf().
say <- function(en, id, ...) {
  text <- if (current_language() == "id") id else en
  if (...length()) sprintf(text, ...) else text
}

number_text <- function(x, digits = 3) {
  x <- round(x, digits) + 0 # tambah nol mengubah -0 menjadi 0
  mark <- if (current_language() == "id") "," else "."
  ifelse(is.na(x), "\u2013", formatC(x, format = "f", digits = digits, decimal.mark = mark))
}

# P value yang sangat kecil tidak ditulis 0,000.
p_text <- function(p) ifelse(!is.na(p) & p < 0.001, paste("<", number_text(0.001)), number_text(p))

p_equation <- function(p) paste0("p ", ifelse(!is.na(p) & p < 0.001, "", "= "), p_text(p))
percent_text <- function(x) {
  percent <- 100 * x
  paste0(number_text(percent, if (abs(percent - round(percent)) < 1e-9) 0 else 1), "%")
}
