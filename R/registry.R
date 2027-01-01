# Daftar modul dan penyusunan hasilnya. Hanya berkas ini yang mengenal semua
# modul; bagian lain memintanya lewat fungsi di sini.

# Urutan ini juga urutan di layar.
analysis_modules <- function() {
  list(solution_module(), assumptions_module(), measurement_module(), redundancy_module(), structural_module(),
       moderation_module(), mediation_module(), copula_module(), prediction_module(), ipma_module(), nca_module(), comparison_module(), groups_module())
}

# Modul yang kebutuhannya dipenuhi hasil metode ini.
modules_for <- function(fit) Filter(function(m) all(m$needs %in% provides(fit)), analysis_modules())

from_modules <- function(part, result) unlist(lapply(modules_for(result$fit), function(m) m[[part]](result)), recursive = FALSE)

table_definitions <- function() {
  unlist(lapply(analysis_modules(), function(m) lapply(m$tables(), c, list(stage = m$stage))), recursive = FALSE)
}

# Semua hasil sebagai data.frame dengan nama kolom tetap.
result_tables <- function(fit, bootstrap = NULL, prediction = NULL, extras = list()) {
  from_modules("data", c(list(fit = fit, bootstrap = bootstrap, prediction = prediction), extras))
}

# Status setiap sel yang dinilai, per tabel dan kolom.
cell_statuses <- function(fit, bootstrap = NULL, extras = list()) from_modules("statuses", c(list(fit = fit, bootstrap = bootstrap), extras))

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
    # Judul yang bergantung pada data, misalnya nama kelompok.
    labels <- vapply(columns, function(col) col$label, "", USE.NAMES = FALSE)
    own <- match(names(data), names(attr(data, "labels")))
    labels[!is.na(own)] <- attr(data, "labels")[own[!is.na(own)]]
    flags <- lapply(names(data), function(name) unname(statuses[[key]][[name]]) %||% rep("", NROW(data)))
    list(
      key = key, title = definition$title, stage = definition$stage,
      note = definition$note, keys = names(data), labels = labels,
      types = vapply(columns, function(col) col$type, "", USE.NAMES = FALSE),
      values = unname(as.list(data)), flags = flags
    )
  })
  Filter(Negate(is.null), shown)
}
