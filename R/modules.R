# Analisis tersusun dari modul. Menambah analisis berarti menulis satu berkas
# module-*.R dan mendaftarkannya di analysis_modules(); layar, laporan, CSV, dan
# penilaian mengikutinya. Setiap modul berisi:
#   key       nama modul
#   stage     tahap hasil: "solution", "measurement", atau "structural"
#   tables()  definisi tabel (judul, catatan, kolom)
#   data()    isi tabel sebagai data.frame bernama sama dengan definisinya
#   statuses() tanda "warn"/"bad" per sel; memakai fungsi status yang sama
#             dengan findings()
#   findings() daftar finding()
# Tiga fungsi terakhir menerima `result`: fit, bootstrap, prediction, level,
# dan sound (pengukuran dan prediktor layak, jadi jalur boleh ditafsirkan).
none <- function(...) list()
module <- function(key, stage = key, tables = none, data = none, statuses = none, findings = none) {
  list(key = key, stage = stage, tables = tables, data = data, statuses = statuses, findings = findings)
}

# Urutan ini juga urutan di layar.
analysis_modules <- function() {
  list(solution_module(), measurement_module(), structural_module(), moderation_module(),
       mediation_module(), prediction_module())
}

from_modules <- function(part, ...) unlist(lapply(analysis_modules(), function(m) m[[part]](...)), recursive = FALSE)

table_definitions <- function() {
  unlist(lapply(analysis_modules(), function(m) lapply(m$tables(), c, list(stage = m$stage))), recursive = FALSE)
}

# Semua hasil sebagai data.frame dengan nama kolom tetap.
result_tables <- function(fit, bootstrap = NULL, prediction = NULL) {
  from_modules("data", list(fit = fit, bootstrap = bootstrap, prediction = prediction))
}

# Status setiap sel yang dinilai, per tabel dan kolom.
cell_statuses <- function(fit, bootstrap = NULL) from_modules("statuses", list(fit = fit, bootstrap = bootstrap))

# Nilai satu kelompok parameter, dengan interval bila ada bootstrap.
parameter_table <- function(result, group) {
  if (!is.null(result$bootstrap)) return(result$bootstrap$tables[[group]])
  values <- parameter_groups(result$fit)[[group]]
  data.frame(parameter = as.character(names(values)), estimate = unname(values))
}

# Definisi tabel hasil. Layar, laporan, dan CSV memakai daftar ini, jadi
# tabel baru cukup ditambahkan di sini dan di result_tables().
# Jenis kolom: "text", "number", atau "p".
column <- function(label, type = "number") list(label = label, type = type)

interval_columns <- function() {
  list(
    se = column("Standard error (STDEV)"), t = column("t value"), p = column(say("p value", "p value"), "p"),
    lower = column(say("Lower bound", "Batas bawah")), upper = column(say("Upper bound", "Batas atas"))
  )
}

construct_column <- function() column(say("Construct", "Konstruk"), "text")
indicator_column <- function() column(say("Indicator", "Indikator"), "text")
parameter_columns <- function() {
  c(list(parameter = column(say("Path", "Jalur"), "text"), estimate = column(say("Coefficient", "Koefisien"))), interval_columns())
}

# Bentuk siap tampil: setiap kolom membawa judul dan jenisnya sendiri, sehingga
# nama konstruk tidak pernah tertukar dengan nama kolom.
display_tables <- function(tables, statuses = list()) {
  definitions <- table_definitions()
  shown <- lapply(names(definitions), function(key) {
    data <- tables[[key]]
    if (!NROW(data)) return(NULL)
    definition <- definitions[[key]]
    columns <- definition$columns[names(data)]
    if (is.null(definition$columns)) {
      first <- if (key == "cross_loadings") say("Indicator", "Indikator") else say("Construct", "Konstruk")
      columns <- c(list(column(first, "text")), lapply(names(data)[-1], column))
    }
    flags <- lapply(names(data), function(name) unname(statuses[[key]][[name]]) %||% rep("", NROW(data)))
    list(
      key = key, title = definition$title, stage = definition$stage,
      note = definition$note, keys = names(data), labels = vapply(columns, function(col) col$label, "", USE.NAMES = FALSE),
      types = vapply(columns, function(col) col$type, "", USE.NAMES = FALSE),
      values = unname(as.list(data)), flags = flags
    )
  })
  Filter(Negate(is.null), shown)
}
