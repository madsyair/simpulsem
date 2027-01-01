MIN_OBSERVATIONS <- 10

# Jawaban teks yang urutannya tidak meragukan. "Kurang setuju" sengaja tidak
# dikenali karena letaknya berbeda-beda antarkuesioner.
LIKERT_CODES <- c(
  "sangat tidak setuju" = 1, "tidak setuju" = 2, "netral" = 3, "ragu-ragu" = 3, "ragu ragu" = 3,
  "setuju" = 4, "sangat setuju" = 5,
  "strongly disagree" = 1, "disagree" = 2, "neutral" = 3, "neither agree nor disagree" = 3,
  "agree" = 4, "strongly agree" = 5
)

#' Membaca berkas CSV
#'
#' Pemisah kolom (koma, titik koma, atau tab), tanda desimal, dan pengodean
#' huruf dikenali otomatis. Jawaban teks "Sangat tidak setuju" sampai "Sangat
#' setuju" diubah menjadi 1 sampai 5 bila berkas juga memuat jawaban tengah
#' ("Netral" atau "Ragu-ragu"); tanpa jawaban tengah skalanya mungkin empat
#' tingkat, jadi tidak ditebak.
#'
#' @param file Lokasi berkas CSV dengan nama kolom di baris pertama.
#' @param missing_codes Nilai yang dianggap kosong: vektor angka, atau teks
#'   seperti `"-99; -98"`.
#' @param answer_codes Angka untuk setiap jawaban teks, misalnya
#'   `c(STS = 1, TS = 2, N = 3, S = 4, SS = 5)`. `NULL` memakai pengenalan
#'   otomatis di atas.
#' @return `list` berisi `data` (kolom angka), `table` (semua kolom apa adanya
#'   beserta tipenya), `line` (nomor baris di file), `ignored` (`data.frame` kolom
#'   yang tidak dipakai beserta contoh isinya), `coded` (kolom jawaban teks
#'   yang dikodekan), `answers` (jawaban teks yang belum dikodekan),
#'   `categories` (kolom teks yang dapat dipakai sebagai kelompok),
#'   `thousands` (kolom yang titiknya dibaca sebagai pemisah ribuan), dan
#'   `n_missing` (banyaknya sel kosong).
#' @examples
#' f <- tempfile(fileext = ".csv")
#' writeLines(c("x1;x2;nama", "1,5;2;Ani", "2,5;3;Budi"), f)
#' read_survey(f)
#' @export
read_survey <- function(file, missing_codes = NULL, answer_codes = NULL) {
  survey <- parse_survey(file, missing_codes, answer_codes)
  if (!length(survey$data)) no_numeric_columns(survey$ignored)
  survey
}

no_numeric_columns <- function(ignored) {
  stop_user(say(
    "There are no numeric columns. Row %d of column \"%s\" contains \"%s\". Turn text answers into numbers, e.g. Agree = 4.",
    "Tidak ada kolom angka di file ini. Baris %d kolom \"%s\" berisi \"%s\". Ubah jawaban teks menjadi angka, misalnya Setuju = 4.",
    ignored$row[1], ignored$column[1], ignored$example[1]
  ))
}

# Seperti read_survey(), tetapi boleh menghasilkan nol kolom angka supaya
# aplikasi dapat menanyakan arti jawaban teksnya.
parse_survey <- function(file, missing_codes = NULL, answer_codes = NULL) {
  codes <- parse_codes(missing_codes)
  raw <- read_text_table(decode_lines(file))
  decimal_comma <- attr(raw, "separator") != ","
  thousands <- decimal_comma && dots_mark_thousands(unlist(raw, use.names = FALSE))
  parsed <- lapply(raw, parse_number, decimal_comma = decimal_comma, thousands = thousands)
  is_text <- vapply(parsed, is.null, NA)
  likert <- likert_columns(raw[is_text])
  if (!is.null(answer_codes)) {
    chosen <- code_answers(raw[is_text], answer_codes)
    likert[names(chosen)] <- chosen
  }
  parsed[names(likert)] <- likert
  numeric <- !vapply(parsed, is.null, NA)
  ignored <- describe_ignored(raw[!numeric], decimal_comma, thousands, attr(raw, "row"))
  data <- as.data.frame(lapply(parsed[numeric], function(v) replace(v, v %in% codes, NA)),
                        optional = TRUE)
  names(data) <- names(raw)[numeric]
  # Seluruh isi file untuk editor: kolom yang semula teks tetap teks, termasuk
  # jawaban Likert yang dikodekan.
  from_numbers <- !is_text
  table <- Map(function(name, values, number) list(name = name, type = if (number) "number" else "text", values = values),
               names(raw), ifelse(from_numbers, parsed, raw), from_numbers, USE.NAMES = FALSE)
  list(data = data, table = table, line = attr(raw, "row"), ignored = ignored, coded = names(likert), answers = open_answers(raw[!numeric]),
       categories = group_columns(raw[!numeric]),
       thousands = if (thousands) names(raw)[numeric & vapply(raw, function(x) any(grepl(".", x, fixed = TRUE)), NA)], n_missing = sum(is.na(data)))
}

# Mengenali UTF-8, UTF-16 (dari Excel "Unicode Text"), dan Windows-1252.
decode_lines <- function(file) {
  bytes <- readBin(file, "raw", file.size(file))
  if (length(bytes) > 3 && identical(bytes[1:2], as.raw(c(0x50, 0x4b)))) {
    stop_user(say(
      "This is an Excel file. In Excel choose Save As, then CSV, and open the CSV file.",
      "Ini file Excel. Di Excel pilih Save As, lalu CSV, dan buka file CSV-nya."
    ))
  }
  if (length(bytes) > 3 && identical(bytes[1:2], as.raw(c(0xd0, 0xcf)))) {
    stop_user(say(
      "This is an old Excel file (.xls). In Excel choose Save As, then Excel Workbook (.xlsx), and open that file.",
      "Ini file Excel lama (.xls). Di Excel pilih Save As, lalu Excel Workbook (.xlsx), dan buka file itu."
    ))
  }
  utf16 <- length(bytes) > 1 && (identical(bytes[1:2], as.raw(c(0xff, 0xfe))) ||
                                   identical(bytes[1:2], as.raw(c(0xfe, 0xff))))
  if (utf16) {
    text <- iconv(list(bytes), "UTF-16", "UTF-8")
  } else {
    if (any(bytes == 0)) stop_user(say("This is not a CSV text file.", "File ini bukan file teks CSV."))
    text <- rawToChar(bytes)
    text <- if (validUTF8(text)) `Encoding<-`(text, "UTF-8") else iconv(text, "CP1252", "UTF-8", sub = "?")
  }
  lines <- strsplit(sub("^\ufeff", "", text), "\r\n|\n|\r")[[1]]
  row <- which(nzchar(gsub("[,;\t \"]", "", lines)))
  lines <- lines[row]
  if (length(lines) < 2) {
    stop_user(say(
      "The file needs a row of column names and at least one row of data.",
      "File harus berisi baris nama kolom dan paling sedikit satu baris data."
    ))
  }
  structure(lines, row = row)
}

read_text_table <- function(lines) {
  separator <- guess_separator(lines[1])
  cells <- tryCatch(
    scan_cells(lines, separator),
    error = function(e) {
      stop_user(say("The CSV file cannot be read. Look for an unmatched quotation mark.",
                    "File CSV tidak dapat dibaca. Periksa tanda kutip yang tidak berpasangan."))
    }
  )
  header <- trimws(cells[[1]])
  rows <- cells[-1]
  # Nomor baris di file asal, termasuk baris kosong yang dilewati. Teks berbaris
  # banyak di dalam tanda kutip membuat nomornya hanya perkiraan.
  row <- if (length(cells) == length(lines)) attr(lines, "row")[-1] else seq_along(rows) + 1L
  # Excel kadang menambah pemisah kosong di akhir baris.
  while (length(header) > 1 && !nzchar(header[length(header)]) &&
           all(vapply(rows, function(r) length(r) < length(header) || !nzchar(trimws(r[length(header)])), NA))) {
    header <- header[-length(header)]
  }
  width <- length(header)
  extra <- vapply(rows, function(r) length(r) > width && any(nzchar(trimws(r[-seq_len(width)]))), NA)
  if (any(extra)) {
    stop_user(say(
      "Row %d has more columns than the header (%d).", "Baris %d punya lebih banyak kolom daripada header (%d).",
      row[which(extra)[1]], width
    ))
  }
  if (any(!nzchar(header))) {
    stop_user(say("Column %d has no name.", "Kolom ke-%d tidak punya nama.", which(!nzchar(header))[1]))
  }
  if (anyDuplicated(header)) {
    stop_user(say("Duplicate column names: ", "Nama kolom ganda: "), quote_list(unique(header[duplicated(header)])))
  }
  table <- matrix(unlist(lapply(rows, function(r) r[seq_len(width)])), ncol = width, byrow = TRUE)
  table[] <- trimws(table)
  table[table %in% c("", "NA", "N/A", ".", "-")] <- NA
  columns <- stats::setNames(lapply(seq_len(width), function(j) table[, j]), header)
  structure(columns, separator = separator, row = row)
}

scan_cells <- function(lines, separator) {
  if (!any(grepl("\"", lines, fixed = TRUE))) {
    # strsplit membuang sel kosong terakhir; penambah sementara mencegahnya.
    cells <- strsplit(paste0(lines, separator, "x"), separator, fixed = TRUE)
    return(lapply(cells, function(row) row[-length(row)]))
  }
  width <- utils::count.fields(textConnection(lines), sep = separator, quote = "\"", comment.char = "")
  if (anyNA(width)) {
    stop_user(say("A cell contains a line break. Remove it and save the file again.",
                  "Ada sel yang memuat line break. Hapus, lalu simpan ulang filenya."))
  }
  values <- scan(text = lines, what = "", sep = separator, quote = "\"", quiet = TRUE,
                 comment.char = "", na.strings = character(0))
  unname(split(values, rep(seq_along(width), width)))
}

guess_separator <- function(header) {
  candidates <- c(",", ";", "\t")
  outside_quotes <- gsub("\"[^\"]*\"", "", header)
  counts <- vapply(candidates, function(s) {
    sum(gregexpr(s, outside_quotes, fixed = TRUE)[[1]] > 0)
  }, 0L)
  if (max(counts) == 0) "," else candidates[which.max(counts)]
}

# Pada file dengan desimal koma, titik adalah pemisah ribuan (1.500 berarti
# seribu lima ratus) bila di seluruh file selalu diikuti tepat tiga angka.
# Satu saja titik desimal yang jelas, misalnya 0.5, membatalkannya.
THOUSANDS <- "^-?[1-9][0-9]{0,2}(\\.[0-9]{3})+(,[0-9]+)?$"

dots_mark_thousands <- function(x) {
  dotted <- x[grepl("^-?[0-9.]*\\.[0-9.]*(,[0-9]+)?$", x) & grepl("[0-9]", x)]
  length(dotted) > 0 && all(grepl(THOUSANDS, dotted))
}

to_number <- function(x, decimal_comma, thousands = FALSE) {
  x <- sub("^\u2212", "-", x)
  if (decimal_comma) {
    if (thousands) x <- gsub(".", "", x, fixed = TRUE)
    x <- sub(",", ".", x, fixed = TRUE)
  }
  suppressWarnings(as.numeric(x))
}

# NULL bila kolom memuat teks yang bukan angka.
parse_number <- function(x, decimal_comma, thousands) {
  value <- to_number(x, decimal_comma, thousands)
  if (any(is.na(value) & !is.na(x))) NULL else value
}

# Kolom teks yang semua isinya punya angka, sebagai kolom angka.
code_answers <- function(columns, answer_codes) {
  names(answer_codes) <- tolower(names(answer_codes))
  coded <- lapply(columns, function(x) unname(answer_codes[tolower(x)]))
  coded[as.logical(mapply(function(code, x) all(is.na(x) | !is.na(code)), coded, columns))]
}

likert_columns <- function(columns) {
  if (!length(columns)) return(list())
  coded <- code_answers(columns, LIKERT_CODES)
  # Kolom yang hanya sebagian jawabannya dikenali menandakan skala lain,
  # misalnya tujuh tingkat; jangan menebak.
  partial <- vapply(columns, function(x) {
    known <- tolower(x[!is.na(x)]) %in% names(LIKERT_CODES)
    any(known) && !all(known)
  }, NA)
  if (any(unlist(coded) == 3, na.rm = TRUE) && !any(partial)) coded else list()
}

# Jawaban yang muncul di paling sedikit sekian kolom dianggap jawaban kuesioner.
SHARED_COLUMNS <- 3
MAX_ANSWERS <- 20

is_answer <- function(columns) {
  values <- unlist(lapply(columns, function(x) unique(tolower(x[!is.na(x)]))))
  shared <- names(which(table(values) >= SHARED_COLUMNS))
  lapply(columns, function(x) is.na(x) | tolower(x) %in% c(names(LIKERT_CODES), shared))
}

# Jawaban teks dari kolom kuesioner yang belum dikodekan, dengan angka usulan.
open_answers <- function(columns) {
  known <- is_answer(columns)
  asked <- columns[vapply(seq_along(columns), function(j) {
    mean(known[[j]][!is.na(columns[[j]])]) >= 0.5
  }, NA)]
  text <- unlist(asked, use.names = FALSE)
  text <- sort(unique(text[!is.na(text)]))
  text <- text[!duplicated(tolower(text))]
  if (length(text) > MAX_ANSWERS) text <- character(0)
  code <- unname(LIKERT_CODES[tolower(text)])
  data.frame(text = text[order(code)], code = code[order(code)])
}

# Kolom teks yang isinya sedikit dan berulang, misalnya jenis kelamin. Kolom
# jawaban kuesioner tidak termasuk.
MAX_GROUPS <- 12

group_columns <- function(columns) {
  answers <- vapply(is_answer(columns), function(known) mean(known) >= 0.5, NA)
  distinct <- vapply(columns, function(x) length(unique(x[!is.na(x)])), 0L)
  filled <- vapply(columns, function(x) sum(!is.na(x)), 0L)
  columns[!answers & distinct >= 2 & distinct <= MAX_GROUPS & distinct < filled]
}

# Menunjukkan sel yang membuat kolom tidak dapat dibaca. Pada kolom jawaban
# kuesioner yang ditunjuk adalah jawaban yang menyimpang, misalnya salah ketik.
describe_ignored <- function(columns, decimal_comma, thousands, file_row) {
  known <- is_answer(columns)
  text <- lapply(columns, function(x) is.na(to_number(x, decimal_comma, thousands)) & !is.na(x))
  answered <- mapply(function(is_known, is_text) any(is_known & is_text), known, text)
  odd <- Map(function(is_known, is_text) which(is_text & !is_known), known, text)
  strays <- as.logical(answered) & lengths(odd) > 0
  position <- vapply(seq_along(columns), function(j) if (strays[j]) odd[[j]][1] else which(text[[j]])[1], 0L)
  # Kolom kuesioner lebih dahulu, supaya contohnya bukan stempel waktu.
  data.frame(
    column = as.character(names(columns)), row = as.integer(file_row[position]),
    example = as.character(unlist(Map(function(x, i) x[i], columns, position)))
  )[order(!strays, !as.logical(answered)), ]
}

# Kode yang lazim dipakai untuk "tidak menjawab" dan jauh di luar jawaban lain.
COMMON_CODES <- c(88, 97, 98, 99, 888, 999, 9999)

suspect_codes <- function(data) {
  found <- lapply(data, function(v) {
    values <- unique(v[!is.na(v)])
    odd <- values < 0 | values %in% COMMON_CODES
    usual <- values[!odd]
    if (length(usual) && min(usual) >= 0 && max(usual) <= 10) values[odd] else numeric(0)
  })
  sort(unique(unlist(found)))
}

parse_codes <- function(codes) {
  if (!length(codes) || identical(codes, "")) return(numeric(0))
  if (is.numeric(codes)) return(codes)
  parts <- strsplit(gsub("\u2212", "-", codes), "[;,[:space:]]+")[[1]]
  parts <- parts[nzchar(parts)]
  values <- suppressWarnings(as.numeric(parts))
  if (anyNA(values)) {
    stop_user(say("Missing value codes must be numbers, e.g. -99 or -99; -98. Check: ",
                  "Kode missing value harus berupa angka, misalnya -99 atau -99; -98. Periksa: "),
              quote_list(parts[is.na(values)]))
  }
  values
}

# Mengambil kolom yang dipakai model. Nilai kosong tetap NA; penggantiannya
# dilakukan di setiap estimasi agar bootstrap dan PLSpredict tidak bocor.
prepare_data <- function(data, model, missing = "mean") {
  items <- model$raw_items
  check_choice(missing, say("Missing value treatment", "Penanganan missing value"), MISSING_METHODS)
  absent <- setdiff(items, names(data))
  if (length(absent)) stop_user(say("Indicators not found in the data: ", "Indikator tidak ada di data: "), quote_list(absent))
  text <- items[!vapply(data[items], is.numeric, NA)]
  if (length(text)) stop_user(say("Indicators must be numeric: ", "Indikator harus berupa angka: "), quote_list(text))

  x <- as.matrix(data[, items, drop = FALSE])
  x[!is.finite(x)] <- NA
  rownames(x) <- seq_len(nrow(x))
  share <- colMeans(is.na(x))
  empty <- colnames(x)[share == 1]
  if (length(empty)) stop_user(say("Indicators without any value: ", "Indikator tanpa nilai: "), quote_list(empty))
  # Responden yang tidak mengisi satu pun indikator tidak memberi informasi.
  x <- x[rowSums(!is.na(x)) > 0, , drop = FALSE]
  share <- colMeans(is.na(x))
  n_missing <- sum(is.na(x))
  if (missing == "casewise") x <- x[stats::complete.cases(x), , drop = FALSE]
  if (nrow(x) < MIN_OBSERVATIONS) {
    stop_user(say(
      "Only %d respondents can be used; at least %d are needed.",
      "Hanya %d responden yang dapat dipakai; diperlukan paling sedikit %d.", nrow(x), MIN_OBSERVATIONS
    ))
  }
  constant <- colnames(x)[apply(x, 2, function(v) length(unique(v[!is.na(v)]))) < 2]
  if (length(constant)) {
    stop_user(say("All respondents gave the same answer to: ", "Semua responden memberi jawaban sama pada: "), quote_list(constant))
  }
  rows <- as.integer(rownames(x))
  rownames(x) <- NULL
  list(x = x, rows = rows, n_total = nrow(data), n_used = nrow(x), n_missing = n_missing, missing_share = share)
}

# Jawaban pertanyaan global untuk redundancy analysis (F-23).
global_answers <- function(data, model) {
  items <- unique(unlist(model$globals))
  absent <- setdiff(items, names(data))
  if (length(absent)) stop_user(say("Overall questions not found in the data: ", "Pertanyaan global tidak ada di data: "), quote_list(absent))
  text <- items[!vapply(data[items], is.numeric, NA)]
  if (length(text)) stop_user(say("Overall questions must be numeric: ", "Pertanyaan global harus berupa angka: "), quote_list(text))
  x <- as.matrix(data[, items, drop = FALSE])
  x[!is.finite(x)] <- NA
  poor <- items[apply(x, 2, function(v) length(unique(v[!is.na(v)])) < 2)]
  if (length(poor)) stop_user(say("All respondents gave the same answer to: ", "Semua responden memberi jawaban sama pada: "), quote_list(poor))
  x
}

impute_mean <- function(x, means = colMeans(x, na.rm = TRUE)) {
  if (!anyNA(x)) return(x)
  gap <- which(is.na(x), arr.ind = TRUE)
  x[gap] <- means[gap[, 2]]
  x
}

# Ambang relatif terhadap besar nilainya, supaya satuan ukur tidak berpengaruh.
MIN_RELATIVE_SPREAD <- 1e-10

standardise <- function(x) {
  centre <- colMeans(x)
  z <- x - rep(centre, each = nrow(x))
  spread <- sqrt(colSums(z^2) / (nrow(x) - 1))
  if (!isTRUE(all(spread > MIN_RELATIVE_SPREAD * abs(centre) & spread > 0))) {
    stop_user(say("An indicator has no variance in this sample.", "Ada indikator tanpa varians pada sampel ini."))
  }
  list(z = scale_columns(z, 1 / spread), mean = centre, sd = spread)
}
