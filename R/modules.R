# Analisis tersusun dari modul. Menambah analisis berarti menulis satu berkas
# module-*.R dan mendaftarkannya di registry.R; layar, laporan, CSV, dan
# penilaian mengikutinya. Setiap modul berisi:
#   key       nama modul
#   stage     tahap hasil: "solution", "measurement", "structural", "models", atau "groups"
#   tables()  definisi tabel (judul, catatan, kolom)
#   data()    isi tabel sebagai data.frame bernama sama dengan definisinya
#   statuses() tanda "warn"/"bad" per sel; memakai fungsi status yang sama
#             dengan findings()
#   findings() daftar finding()
#   needs     yang harus tersedia di hasil metodenya (provides() di method.R)
# Tiga fungsi terakhir menerima `result`: fit, bootstrap, prediction, level,
# sound (pengukuran dan prediktor layak, jadi jalur boleh ditafsirkan), serta
# hasil analisis tambahan bila diminta: groups, rivals, dan keluaran extras.R.
none <- function(...) list()
module <- function(key, stage = key, tables = none, data = none, statuses = none, findings = none, needs = character(0)) {
  list(key = key, stage = stage, tables = tables, data = data, statuses = statuses, findings = findings, needs = needs)
}

# Nilai satu kelompok parameter, dengan interval bila ada bootstrap.
parameter_table <- function(result, group) {
  if (!is.null(result$bootstrap)) return(result$bootstrap$tables[[group]])
  values <- parameter_groups(result$fit)[[group]]
  data.frame(parameter = as.character(names(values)), estimate = unname(values))
}

# Definisi tabel hasil. Layar, laporan, dan CSV memakai daftar ini, jadi
# tabel baru cukup ditambahkan di modulnya.
# Jenis kolom: "text", "number", "count" (bilangan bulat), "percent" (satu desimal), atau "p".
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
