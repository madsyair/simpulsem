MIN_OBSERVATIONS <- 10

#' Membaca berkas CSV
#'
#' Pemisah kolom (koma, titik koma, atau tab) dan tanda desimal dikenali
#' otomatis. Kolom yang bukan angka tetap dilaporkan agar pengguna tahu
#' mengapa kolom itu tidak dapat dipakai.
#'
#' @param file Lokasi berkas CSV dengan nama kolom di baris pertama.
#' @param missing_codes Nilai yang dianggap kosong, misalnya `-99`.
#' @return `list` berisi `data` (kolom angka) dan `ignored` (nama kolom yang
#'   bukan angka).
#' @examples
#' f <- tempfile(fileext = ".csv")
#' writeLines(c("x1;x2;nama", "1,5;2;Ani", "2,5;3;Budi"), f)
#' read_survey(f)
#' @export
read_survey <- function(file, missing_codes = NULL) {
  lines <- readLines(file, warn = FALSE, encoding = "UTF-8")
  lines <- sub("^\ufeff", "", lines)
  lines <- lines[nzchar(trimws(lines))]
  if (length(lines) < 2) stop_user("Berkas harus berisi baris nama kolom dan paling sedikit satu baris data.")
  if (!all(validUTF8(lines))) lines <- iconv(lines, "latin1", "UTF-8")

  separator <- guess_separator(lines[1])
  raw <- tryCatch(
    utils::read.table(text = lines, sep = separator, header = TRUE, quote = "\"",
                      colClasses = "character", check.names = FALSE, comment.char = "",
                      na.strings = c("", "NA", "N/A", "."), strip.white = TRUE),
    error = function(e) stop_user("Berkas CSV tidak dapat dibaca. Pastikan jumlah kolom setiap baris sama.")
  )
  names(raw) <- trimws(names(raw))
  if (any(!nzchar(names(raw)))) stop_user("Ada kolom tanpa nama di baris pertama.")
  if (anyDuplicated(names(raw))) {
    stop_user("Nama kolom ganda: ", quote_list(unique(names(raw)[duplicated(names(raw))])))
  }
  parsed <- lapply(raw, parse_number, decimal_comma = separator != ",")
  numeric <- !vapply(parsed, is.null, NA)
  if (!any(numeric)) stop_user("Tidak ada kolom angka di berkas ini.")
  data <- as.data.frame(parsed[numeric], check.names = FALSE, optional = TRUE)
  names(data) <- names(raw)[numeric]
  if (length(missing_codes)) {
    data[] <- lapply(data, function(v) replace(v, v %in% missing_codes, NA))
  }
  list(data = data, ignored = names(raw)[!numeric])
}

guess_separator <- function(header) {
  candidates <- c(",", ";", "\t")
  counts <- vapply(candidates, function(s) {
    lengths(regmatches(header, gregexpr(s, header, fixed = TRUE)))
  }, 0L)
  if (max(counts) == 0) "," else candidates[which.max(counts)]
}

# NULL bila kolom memuat teks yang bukan angka.
parse_number <- function(x, decimal_comma) {
  if (decimal_comma) x <- sub(",", ".", x, fixed = TRUE)
  value <- suppressWarnings(as.numeric(x))
  if (any(is.na(value) & !is.na(x))) NULL else value
}

# Mengambil kolom yang dipakai model dan menangani nilai kosong.
prepare_data <- function(data, model, missing = "mean") {
  check_choice(missing, "Penanganan data kosong", c("mean", "casewise"))
  absent <- setdiff(model$item, names(data))
  if (length(absent)) stop_user("Indikator tidak ada di data: ", quote_list(absent))
  text <- model$item[!vapply(data[model$item], is.numeric, NA)]
  if (length(text)) stop_user("Indikator harus berupa angka: ", quote_list(text))

  x <- as.matrix(data[, model$item, drop = FALSE])
  x[!is.finite(x)] <- NA
  n_missing <- sum(is.na(x))
  if (missing == "casewise") x <- x[stats::complete.cases(x), , drop = FALSE]
  empty <- colnames(x)[colSums(!is.na(x)) == 0]
  if (nrow(x) > 0 && length(empty)) stop_user("Indikator tanpa nilai: ", quote_list(empty))
  if (nrow(x) < MIN_OBSERVATIONS) {
    stop_user("Hanya ", nrow(x), " responden yang dapat dipakai; diperlukan paling sedikit ",
              MIN_OBSERVATIONS, ".")
  }
  x <- impute_mean(x)
  constant <- colnames(x)[apply(x, 2, function(v) diff(range(v))) == 0]
  if (length(constant)) {
    stop_user("Semua responden memberi jawaban sama pada indikator: ", quote_list(constant))
  }
  rownames(x) <- NULL
  list(x = x, n_total = nrow(data), n_used = nrow(x), n_missing = n_missing)
}

impute_mean <- function(x, means = colMeans(x, na.rm = TRUE)) {
  gap <- which(is.na(x), arr.ind = TRUE)
  x[gap] <- means[gap[, 2]]
  x
}

standardise <- function(x) {
  centre <- colMeans(x)
  z <- x - rep(centre, each = nrow(x))
  spread <- sqrt(colSums(z^2) / (nrow(x) - 1))
  if (any(spread < .Machine$double.eps^0.5)) stop_user("Ada indikator tanpa variasi pada sampel ini.")
  list(z = scale_columns(z, 1 / spread), mean = centre, sd = spread)
}
