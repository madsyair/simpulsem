COLUMN_LABELS <- c(
  from = "Dari", to = "Ke", estimate = "Estimasi", f2 = "f\u00b2", vif = "VIF",
  se = "Galat baku", t = "t", p = "Nilai p", lower = "Batas bawah", upper = "Batas atas",
  indicator = "Indikator", construct = "Konstruk", loading = "Muatan", weight = "Bobot",
  loading_lower = "Muatan: bawah", loading_upper = "Muatan: atas",
  weight_lower = "Bobot: bawah", weight_upper = "Bobot: atas",
  parameter = "Parameter", r2 = "R\u00b2", r2_adjusted = "R\u00b2 terkoreksi",
  alpha = "Alfa Cronbach", rho_a = "rho_A", rho_c = "rho_C", ave = "AVE",
  q2_predict = "Q\u00b2predict", rmse_pls = "RMSE PLS", rmse_lm = "RMSE LM",
  mae_pls = "MAE PLS", mae_lm = "MAE LM", measure = "Ukuran", value = "Nilai"
)

TABLE_TITLES <- c(
  paths = "Koefisien jalur", indirect = "Pengaruh tidak langsung spesifik",
  total = "Pengaruh total", r2 = "R\u00b2", indicators = "Indikator",
  reliability = "Reliabilitas dan AVE", htmt = "HTMT",
  fornell_larcker = "Fornell-Larcker", prediction = "PLSpredict", fit = "Kecocokan model"
)

STATUS_LABELS <- c(ok = "Memadai", warn = "Perlu ditinjau", bad = "Bermasalah", info = "Catatan")

escape_html <- function(x) {
  x <- gsub("&", "&amp;", x, fixed = TRUE)
  x <- gsub("<", "&lt;", x, fixed = TRUE)
  x <- gsub(">", "&gt;", x, fixed = TRUE)
  gsub("\"", "&quot;", x, fixed = TRUE)
}

html_table <- function(table) {
  labels <- ifelse(names(table) %in% names(COLUMN_LABELS), COLUMN_LABELS[names(table)], names(table))
  cells <- lapply(names(table), function(name) {
    column <- table[[name]]
    if (!is.numeric(column)) return(paste0("<td>", escape_html(column), "</td>"))
    text <- if (name == "p") format_p(column) else number_id(column)
    paste0("<td class=\"n\">", escape_html(text), "</td>")
  })
  rows <- do.call(paste0, cells)
  paste0("<table><thead><tr>", paste0("<th>", escape_html(labels), "</th>", collapse = ""),
         "</tr></thead><tbody>", paste0("<tr>", rows, "</tr>", collapse = ""), "</tbody></table>")
}

format_p <- function(p) ifelse(!is.na(p) & p < 0.001, "< 0,001", number_id(p))

REPORT_STYLE <- paste(
  "body{font:15px/1.5 system-ui,sans-serif;max-width:960px;margin:2rem auto;padding:0 1rem;color:#1c2430}",
  "table{border-collapse:collapse;margin:.5rem 0 1.5rem}th,td{border-bottom:1px solid #cfd6df;padding:.3rem .7rem;text-align:left}",
  ".n{text-align:right;font-variant-numeric:tabular-nums}svg{max-width:100%;height:auto}",
  sep = "\n"
)

# Laporan mandiri dalam satu berkas. Penanda MODEL_DIAGRAM diganti gambar
# kanvas oleh antarmuka.
report_html <- function(result, model) {
  settings <- result$settings
  method <- c(
    paste0("JalurPLS ", result$version, "; skema ", settings$scheme, "; ",
           if (settings$consistent) "PLS konsisten (PLSc)" else "PLS baku"),
    paste0(result$sample$n_used, " dari ", result$sample$n_total, " responden; ",
           result$sample$n_missing, " sel kosong; penanganan: ",
           if (settings$missing == "mean") "rerata indikator" else "membuang responden"),
    if (settings$bootstrap > 0) {
      paste0(settings$bootstrap, " sampel bootstrap; interval persentil ",
             number_id(100 * settings$level, 0), "%; benih acak ", settings$seed)
    },
    paste("Pemeriksaan silang:", result$crosscheck$message)
  )
  findings <- vapply(result$findings, function(f) {
    paste0("<li><b>", STATUS_LABELS[[f$status]], " \u2013 ", escape_html(f$title), ".</b> ",
           escape_html(f$text), "</li>")
  }, "")
  tables <- Filter(function(name) NROW(result$tables[[name]]) > 0, names(TABLE_TITLES))
  sections <- vapply(tables, function(name) {
    paste0("<h2>", TABLE_TITLES[[name]], "</h2>", html_table(result$tables[[name]]))
  }, "")
  paste0(
    "<!DOCTYPE html><html lang=\"id\"><head><meta charset=\"utf-8\"><title>Laporan PLS-SEM</title><style>",
    REPORT_STYLE, "</style></head><body><h1>Laporan PLS-SEM</h1><!--MODEL_DIAGRAM-->",
    "<h2>Metode</h2><ul>", paste0("<li>", escape_html(method), "</li>", collapse = ""), "</ul>",
    "<h2>Penilaian</h2><ul>", paste(findings, collapse = ""), "</ul>",
    paste(sections, collapse = ""), "</body></html>"
  )
}

# Skrip R yang menghitung ulang model tanpa bergantung pada antarmuka.
report_script <- function(model, settings) {
  text <- function(x) encodeString(x, quote = "\"")
  constructs <- vapply(seq_along(model$constructs), function(j) {
    paste0("    list(name = ", text(model$constructs[j]), ", mode = ", text(model$mode[[j]]),
           ",\n         indicators = c(", paste(text(model$indicators[[j]]), collapse = ", "), "))")
  }, "")
  edges <- which(model$inner > 0, arr.ind = TRUE)
  paths <- paste0("    c(", text(model$constructs[edges[, 1]]), ", ",
                  text(model$constructs[edges[, 2]]), ")")
  values <- vapply(settings, function(v) deparse(v), "")
  paste(c(
    "# Skrip ini mengulang analisis JalurPLS. Simpan data sebagai data.csv di folder yang sama.",
    "library(jalurpls)", "",
    "data <- read_survey(\"data.csv\")$data", "",
    "model <- pls_model(", "  constructs = list(",
    paste(constructs, collapse = ",\n"), "  ),", "  paths = list(",
    paste(paths, collapse = ",\n"), "  )", ")", "",
    paste0("hasil <- run_analysis(data, model, list(",
           paste(names(settings), "=", values, collapse = ", "), "))"),
    "hasil$tables", "hasil$crosscheck"
  ), collapse = "\n")
}
