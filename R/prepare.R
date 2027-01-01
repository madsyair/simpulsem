#' Menyiapkan data di R seperti di aplikasi
#'
#' Setiap fungsi adalah padanan satu alat di menu Siapkan data. Skrip R yang
#' diunduh dari aplikasi memakainya untuk mengulang semua langkah persiapan dari
#' data asli, sehingga hasilnya dapat diperiksa orang lain.
#'
#' Responden dikenali dari nomornya, yang disimpan sebagai nama baris. Nomor itu
#' tidak berubah ketika responden lain dihapus. Nilai kosong selalu `NA`.
#'
#' @param data `data.frame` dengan satu baris per responden.
#' @param columns,column Nama kolom.
#' @param codes Untuk `code_text()`, angka setiap jawaban, misalnya
#'   `c(setuju = 4)`, tanpa membedakan huruf besar dan kecil; untuk
#'   `set_missing()`, angka yang berarti tidak menjawab.
#' @param rows Nomor responden.
#' @param values Nilai baru atau nilai pembanding, sebagai teks atau angka.
#' @param types,type `"number"`, `"text"`, `"date"`, atau `"logical"`.
#' @param from,to Nama kolom lama dan baru, atau nilai lama dan baru.
#' @param operator `"=="`, `"!="`, `"<"`, `"<="`, `">"`, `">="`, `"in"`, atau
#'   `"filled"` (terisi).
#' @param limit Persentase kosong tertinggi yang masih dipertahankan.
#' @param low,high Jawaban terendah dan tertinggi di kuesioner.
#' @param names,name Nama kolom baru.
#' @param breaks,labels Batas yang makin besar, dan nama kelompoknya (satu lebih
#'   banyak). Nilai yang sama dengan batas masuk ke kelompok di bawahnya.
#' @param kind `"mean"`, `"sum"`, `"difference"`, atau `"log"`.
#' @param other `data.frame` dari file kedua. Untuk `append_rows()`, kolom
#'   bernama sama diisi dan kolom lain ditambahkan; untuk `join_columns()`,
#'   kolomnya ditambahkan pada responden dengan isi `by` yang sama.
#' @param before Kolom yang akan berada tepat sesudahnya; `NULL` berarti paling belakang.
#' @param by Nama kolom kunci, ada di kedua data dan tidak ganda di `other`.
#' @param separator,choices Pemisah dan daftar pilihan pada jawaban ganda.
#' @return `data.frame` yang sudah diubah.
#' @examples
#' data <- data.frame(KP1 = c(5, 4, NA), KP2 = c(1, 99, 2))
#' data <- set_missing(data, 99)
#' data <- reverse_score(data, "KP2", 1, 5, "KP2_r")
#' drop_sparse(data, c("KP1", "KP2"), 50)
#' @name prepare
NULL

#' @rdname prepare
#' @export
code_text <- function(data, columns, codes) {
  check_columns(data, columns)
  names(codes) <- tolower(names(codes))
  data[columns] <- lapply(data[columns], function(x) {
    number <- unname(codes[tolower(x)])
    unknown <- unique(x[is.na(number) & !is.na(x)])
    if (length(unknown)) stop_user(say("These answers have no number: ", "Jawaban ini belum punya angka: "), quote_list(unknown))
    number
  })
  data
}

#' @rdname prepare
#' @export
set_missing <- function(data, codes, columns = names(data)) {
  check_columns(data, columns)
  numeric <- columns[vapply(data[columns], is.numeric, NA)]
  data[numeric] <- lapply(data[numeric], function(x) replace(x, x %in% codes, NA))
  data
}

#' @rdname prepare
#' @export
edit_cells <- function(data, rows, columns, values) {
  check_columns(data, unique(columns))
  place <- match(row_names(rows), rownames(data))
  for (name in unique(columns)) {
    mine <- columns == name & !is.na(place)
    data[[name]][place[mine]] <- if (is.numeric(data[[name]])) read_number(values[mine]) else as.character(values[mine])
  }
  data
}

#' @rdname prepare
#' @export
add_rows <- function(data, rows) {
  place <- c(seq_len(nrow(data)), rep(NA, length(rows)))
  names <- c(rownames(data), row_names(rows))
  data <- data[place, , drop = FALSE]
  rownames(data) <- names
  data
}

#' @rdname prepare
#' @export
drop_rows <- function(data, rows) data[!rownames(data) %in% row_names(rows), , drop = FALSE]

# as.character(100000) menghasilkan "1e+05", bukan nama baris.
row_names <- function(rows) format(rows, scientific = FALSE, trim = TRUE)

#' @rdname prepare
#' @export
add_columns <- function(data, names, types) {
  check_new(data, names)
  data[names] <- lapply(types, function(type) rep(if (type == "number") NA_real_ else NA_character_, nrow(data)))
  data
}

#' @rdname prepare
#' @export
drop_columns <- function(data, columns) {
  check_columns(data, columns)
  data[setdiff(names(data), columns)]
}

#' @rdname prepare
#' @export
rename_column <- function(data, from, to) {
  check_columns(data, from)
  check_new(data, to)
  names(data)[names(data) == from] <- to
  data
}

# Angka sebagai teks, dan sebaliknya, persis seperti di aplikasi: paling banyak
# 15 angka bermakna untuk pecahan, bilangan bulat ditulis utuh (misalnya NIK
# 16 angka), dan desimal boleh ditulis dengan koma.
as_words <- function(x) {
  if (!is.numeric(x)) return(as.character(x))
  words <- vapply(x, function(v) format(v, digits = 15, scientific = FALSE, trim = TRUE), "", USE.NAMES = FALSE)
  whole <- !is.na(x) & x == round(x) & abs(x) < 2^53
  words[whole] <- sprintf("%.0f", x[whole])
  ifelse(is.na(x), NA, words)
}

read_number <- function(x) {
  x <- sub("^([-+]?[0-9]*),([0-9]+)$", "\\1.\\2", sub("^\u2212", "-", x))
  suppressWarnings(as.numeric(x))
}

TRUE_WORDS <- c("true", "yes", "ya", "benar", "1")
FALSE_WORDS <- c("false", "no", "tidak", "salah", "0")

#' @rdname prepare
#' @export
set_type <- function(data, columns, type) {
  check_columns(data, columns)
  check_choice(type, say("The column type", "Tipe kolom"), c("number", "text", "date", "logical"))
  convert <- switch(type,
    number = read_number,
    text = as.character,
    date = function(x) {
      part <- "^([0-9]{4})[-/]([0-9]{1,2})[-/]([0-9]{1,2})(.*)$"
      day <- as.Date(ifelse(grepl(part, x), gsub("/", "-", sub(part, "\\1-\\2-\\3", x)), NA), "%Y-%m-%d")
      time <- trimws(sub("^T", " ", sub(part, "\\4", x)))
      ifelse(is.na(day), NA, trimws(paste(format(day), time)))
    },
    logical = function(x) ifelse(tolower(x) %in% TRUE_WORDS, "TRUE", ifelse(tolower(x) %in% FALSE_WORDS, "FALSE", NA))
  )
  data[columns] <- Map(function(x, name) {
    new <- convert(as_words(x))
    if (any(is.na(new) & !is.na(x))) {
      stop_user(say("Column \"%s\" contains \"%s\", which does not fit its new type.", "Kolom \"%s\" berisi \"%s\", yang tidak sesuai dengan tipe barunya.",
                    name, x[is.na(new) & !is.na(x)][1]))
    }
    new
  }, data[columns], columns)
  data
}

#' @rdname prepare
#' @export
keep_rows <- function(data, column, operator, values = NULL) {
  check_columns(data, column)
  x <- data[[column]]
  keep <- switch(operator,
    "in" = x %in% values, filled = TRUE, "==" = x == values, "!=" = x != values,
    "<" = x < values, "<=" = x <= values, ">" = x > values, ">=" = x >= values,
    stop_user(say("Unknown operator: ", "Operator tidak dikenal: "), operator)
  )
  data[!is.na(x) & keep %in% TRUE, , drop = FALSE]
}

#' @rdname prepare
#' @export
drop_sparse <- function(data, columns, limit) {
  check_columns(data, columns)
  data[rowSums(is.na(data[columns])) * 100 <= limit * length(columns), , drop = FALSE]
}

#' @rdname prepare
#' @export
drop_duplicates <- function(data, columns) {
  check_columns(data, columns)
  answered <- rowSums(!is.na(data[columns])) > 0
  data[!(duplicated(data[columns]) & answered), , drop = FALSE]
}

#' @rdname prepare
#' @export
reverse_score <- function(data, columns, low, high, names = paste0(columns, "_r")) {
  check_columns(data, columns)
  check_new(data, names)
  outside <- columns[vapply(data[columns], function(x) any(x < low | x > high, na.rm = TRUE), NA)]
  if (length(outside)) {
    stop_user(say("Answers outside the scale %s to %s in: ", "Ada jawaban di luar skala %s sampai %s pada: ", low, high), quote_list(outside))
  }
  data[names] <- lapply(data[columns], function(x) low + high - x)
  data
}

#' @rdname prepare
#' @export
recode_values <- function(data, column, from, to, type, name) {
  check_columns(data, column)
  check_new(data, name)
  x <- data[[column]]
  place <- match(x, from)
  new <- ifelse(is.na(place), as_words(x), as_words(to)[place])
  data[[name]] <- if (type == "number") read_number(new) else new
  data
}

#' @rdname prepare
#' @export
cut_groups <- function(data, column, breaks, labels, name) {
  check_columns(data, column)
  check_new(data, name)
  data[[name]] <- as.character(cut(data[[column]], c(-Inf, breaks, Inf), labels))
  data
}

#' @rdname prepare
#' @export
compute_column <- function(data, kind, columns, name) {
  check_columns(data, columns)
  check_new(data, name)
  x <- unname(as.list(data[columns]))
  # Dijumlahkan berurutan seperti di aplikasi: rowSums() memakai presisi lebih
  # tinggi, sehingga rata-rata tepat di batas saringan dapat jatuh di sisi lain.
  data[[name]] <- unname(switch(kind,
    mean = Reduce(`+`, x) / length(x), sum = Reduce(`+`, x), difference = Reduce(`-`, x),
    log = signif(log(replace(x[[1]], x[[1]] <= 0, NA)), 12),
    stop_user(say("Unknown calculation: ", "Perhitungan tidak dikenal: "), kind)
  ))
  data
}

#' @rdname prepare
#' @export
split_choices <- function(data, column, separator, choices, names = paste0(column, ": ", choices)) {
  check_columns(data, column)
  check_new(data, names)
  chosen <- lapply(strsplit(data[[column]], separator, fixed = TRUE), trim_edges)
  blank <- is.na(data[[column]])
  data[names] <- lapply(choices, function(choice) ifelse(blank, NA, as.numeric(vapply(chosen, function(x) choice %in% x, NA))))
  data
}

# Spasi jenis apa pun di tepi dibuang, termasuk spasi tak putus; sama dengan
# trimEdges() di aplikasi.
trim_edges <- function(x) trimws(enc2utf8(x), whitespace = "[\\h\\v]")

check_columns <- function(data, columns) {
  absent <- setdiff(columns, names(data))
  if (length(absent)) stop_user(say("These columns are not in the data: ", "Kolom ini tidak ada di data: "), quote_list(absent))
}

check_new <- function(data, names) {
  taken <- c(intersect(names, names(data)), names[duplicated(names)])
  if (length(taken)) stop_user(say("These column names are already used: ", "Nama kolom ini sudah dipakai: "), quote_list(unique(taken)))
}

#' @rdname prepare
#' @export
append_rows <- function(data, other, rows) {
  if (length(rows) != nrow(other)) stop_user(say("`rows` must have one number per new respondent.", "`rows` harus punya satu nomor per responden baru."))
  size <- nrow(data)
  fresh <- setdiff(names(other), names(data))
  data[fresh] <- lapply(other[fresh], function(x) rep(x[NA_integer_], size))
  data <- add_rows(data, rows)
  data[names(other)] <- Map(function(x, more) replace(x, size + seq_along(rows), more), data[names(other)], other)
  data
}

#' @rdname prepare
#' @export
join_columns <- function(data, other, by) {
  check_columns(data, by)
  check_columns(other, by)
  added <- setdiff(names(other), by)
  check_new(data, added)
  # Hanya A sampai Z yang disamakan, sama dengan keyText() di aplikasi.
  key <- function(x) chartr("ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz", trim_edges(if (is.numeric(x)) as_words(x) else x))
  place <- match(key(data[[by]]), key(other[[by]]), incomparables = NA)
  data[added] <- lapply(other[added], function(x) x[place])
  data
}

#' @rdname prepare
#' @export
move_column <- function(data, column, before = NULL) {
  check_columns(data, c(column, before))
  rest <- setdiff(names(data), column)
  data[append(rest, column, after = if (is.null(before)) length(rest) else match(before, rest) - 1)]
}
