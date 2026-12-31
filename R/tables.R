# Definisi tabel hasil. Layar, laporan, dan CSV memakai daftar ini, jadi
# tabel baru cukup ditambahkan di sini dan di result_tables().
# Jenis kolom: "text", "number", atau "p".
column <- function(label, type = "number", flag = NULL) list(label = label, type = type, flag = flag)

flag_below <- function(good, poor = -Inf) {
  function(x) ifelse(is.na(x) | x >= good, "", ifelse(x < poor, "bad", "warn"))
}
flag_loading <- function(x) ifelse(x >= LOADING_GOOD, "", ifelse(x < LOADING_WEAK, "bad", "warn"))
flag_vif <- function(x) sub("ok", "", ifelse(is.na(x), "", vif_status(x)))
flag_htmt <- function(x) ifelse(is.na(x) | x < HTMT_STRICT, "", ifelse(x >= HTMT_LOOSE, "bad", "warn"))

INTERVAL_COLUMNS <- list(
  se = column("Galat baku"), t = column("t"), p = column("Nilai p", "p"),
  lower = column("Batas bawah"), upper = column("Batas atas")
)

table_definitions <- function() {
  parameter <- c(list(parameter = column("Rute", "text"), estimate = column("Estimasi")), INTERVAL_COLUMNS)
  list(
    indicators = list(
      title = "Indikator", english = "outer loadings, outer weights", stage = "Model pengukuran",
      note = "Baca muatan untuk konstruk reflektif dan bobot untuk konstruk formatif.",
      columns = list(
        indicator = column("Indikator", "text"), construct = column("Konstruk", "text"),
        loading = column("Muatan", flag = flag_loading), loading_lower = column("Muatan: bawah"),
        loading_upper = column("Muatan: atas"), weight = column("Bobot"),
        weight_lower = column("Bobot: bawah"), weight_upper = column("Bobot: atas"), vif = column("VIF")
      )
    ),
    reliability = list(
      title = "Reliabilitas dan validitas konvergen", english = "construct reliability and validity",
      stage = "Model pengukuran",
      note = "Seberapa konsisten butir mengukur konstruknya. Hanya untuk konstruk reflektif dengan dua butir atau lebih.",
      columns = list(
        construct = column("Konstruk", "text"), alpha = column("Alfa Cronbach", flag = flag_below(RELIABILITY_GOOD)),
        rho_a = column("rho_A", flag = flag_below(RELIABILITY_GOOD, RELIABILITY_POOR)),
        rho_c = column("rho_C", flag = flag_below(RELIABILITY_GOOD, RELIABILITY_POOR)),
        ave = column("AVE", flag = flag_below(AVE_GOOD))
      )
    ),
    htmt = list(
      title = "HTMT", english = "heterotrait-monotrait ratio", stage = "Model pengukuran",
      note = "Apakah dua konstruk benar-benar berbeda. Makin mendekati 1, makin sulit dibedakan.",
      columns = list(parameter = column("Pasangan konstruk", "text"), estimate = column("HTMT", flag = flag_htmt),
                     lower = column("Batas bawah"), upper = column("Batas atas"))
    ),
    fornell_larcker = list(
      title = "Fornell-Larcker", english = "Fornell-Larcker criterion", stage = "Model pengukuran",
      note = "Akar AVE di diagonal, korelasi antarkonstruk di bawahnya. HTMT lebih peka dan sebaiknya diutamakan."
    ),
    paths = list(
      title = "Koefisien jalur", english = "path coefficients", stage = "Model struktural",
      note = paste(
        "Bila batas bawah dan batas atas berada di sisi yang sama dari nol, hubungan itu didukung data.",
        "Nilai p memakai pendekatan t dan dapat sedikit berbeda; keputusan aplikasi memakai interval."
      ),
      columns = c(list(from = column("Dari", "text"), to = column("Ke", "text"), estimate = column("Koefisien")),
                  INTERVAL_COLUMNS, list(f2 = column("f\u00b2"), vif = column("VIF", flag = flag_vif)))
    ),
    r2 = list(
      title = "R\u00b2", english = "R-square", stage = "Model struktural",
      note = "Bagian ragam konstruk yang dijelaskan prediktornya. Besar kecilnya bergantung pada bidang ilmu.",
      columns = list(construct = column("Konstruk", "text"), r2 = column("R\u00b2"), r2_adjusted = column("R\u00b2 terkoreksi"))
    ),
    indirect = list(
      title = "Pengaruh tidak langsung", english = "specific indirect effects", stage = "Model struktural",
      note = "Pengaruh yang melewati konstruk perantara (mediasi).",
      columns = c(parameter, list(type = column("Jenis mediasi", "text")))
    ),
    total = list(
      title = "Pengaruh total", english = "total effects", stage = "Model struktural",
      note = "Pengaruh langsung ditambah semua pengaruh tidak langsung.", columns = parameter
    ),
    prediction = list(
      title = "PLSpredict", english = "PLSpredict", stage = "Model struktural",
      note = "Galat saat menebak jawaban responden yang tidak dipakai membangun model. LM adalah regresi linear sebagai pembanding.",
      columns = list(
        indicator = column("Indikator", "text"), construct = column("Konstruk", "text"),
        q2_predict = column("Q\u00b2predict"), rmse_pls = column("RMSE PLS"), rmse_lm = column("RMSE LM"),
        mae_pls = column("MAE PLS"), mae_lm = column("MAE LM")
      )
    ),
    fit = list(
      title = "SRMR", english = "standardized root mean square residual", stage = "Model struktural",
      note = paste0(
        "Selisih korelasi data dan korelasi menurut model. Model jenuh hanya menguji pengukuran, model estimasi ikut menguji panah. ",
        "Pedoman di bawah ", number_id(SRMR_GUIDE, 2), " berasal dari CB-SEM dan masih diperdebatkan untuk PLS-SEM."
      ),
      columns = list(measure = column("Model", "text"), value = column("SRMR"))
    )
  )
}

# Semua hasil sebagai data.frame dengan nama kolom tetap.
result_tables <- function(fit, bootstrap = NULL, prediction = NULL) {
  model <- fit$model
  groups <- parameter_groups(fit)
  edges <- model$index$edges
  parameter_table <- function(group) {
    if (!is.null(bootstrap)) return(bootstrap$tables[[group]])
    data.frame(parameter = as.character(names(groups[[group]])), estimate = unname(groups[[group]]))
  }
  interval <- function(group, prefix) {
    if (is.null(bootstrap)) return(data.frame(row.names = seq_along(model$item)))
    stats::setNames(bootstrap$tables[[group]][c("lower", "upper")], paste0(prefix, c("_lower", "_upper")))
  }
  indirect <- parameter_table("specific")
  if (!is.null(bootstrap)) indirect$type <- mediation_types(fit, bootstrap)
  implied <- implied_correlation(fit$correlation, fit$paths, model)
  list(
    indicators = cbind(
      data.frame(indicator = model$item, construct = rep(model$constructs, lengths(model$block)),
                 loading = unname(groups$loadings)),
      interval("loadings", "loading"), weight = unname(groups$weights),
      interval("weights", "weight"), vif = unname(outer_vif(fit$r, model))
    ),
    reliability = data.frame(construct = as.character(rownames(fit$reliability)), fit$reliability, row.names = NULL),
    htmt = parameter_table("htmt")[c("parameter", "estimate", if (!is.null(bootstrap)) c("lower", "upper"))],
    fornell_larcker = fornell_larcker(fit),
    paths = cbind(
      data.frame(from = model$constructs[edges[, 1]], to = model$constructs[edges[, 2]]),
      parameter_table("paths")[-1], f2 = fit$f2[edges], vif = fit$vif[edges]
    ),
    r2 = data.frame(construct = names(fit$r2), r2 = unname(fit$r2), r2_adjusted = unname(adjusted_r2(fit))),
    indirect = indirect, total = parameter_table("total"), prediction = prediction,
    fit = data.frame(measure = c("Model jenuh", "Model estimasi"), value = c(
      srmr(fit$r, fit$loadings, fit$correlation, model), srmr(fit$r, fit$loadings, implied, model)
    )),
    formative_items = which(model$mode[rep(model$constructs, lengths(model$block))] == "formative", useNames = FALSE)
  )
}

# Akar AVE di diagonal, korelasi konstruk di bawahnya.
fornell_larcker <- function(fit) {
  table <- fit$correlation
  table[upper.tri(table)] <- NA
  ave <- stats::setNames(fit$reliability[, "ave"], rownames(fit$reliability))
  diag(table) <- sqrt(ave[rownames(table)])
  data.frame(construct = rownames(table), table, row.names = NULL, check.names = FALSE)
}

# Bentuk siap tampil: setiap kolom membawa judul dan jenisnya sendiri, sehingga
# nama konstruk tidak pernah tertukar dengan nama kolom.
display_tables <- function(tables) {
  definitions <- table_definitions()
  shown <- lapply(names(definitions), function(key) {
    data <- tables[[key]]
    if (!NROW(data)) return(NULL)
    definition <- definitions[[key]]
    columns <- definition$columns[names(data)]
    if (is.null(definition$columns)) {
      columns <- c(list(column("Konstruk", "text")), lapply(names(data)[-1], column))
    }
    flags <- Map(function(values, col) {
      if (is.null(col$flag)) rep("", length(values)) else col$flag(values)
    }, unname(as.list(data)), unname(columns))
    if (key == "indicators") flags[[3]][tables$formative_items] <- ""
    list(
      key = key, title = definition$title, english = definition$english, stage = definition$stage,
      note = definition$note, keys = names(data), labels = vapply(columns, function(col) col$label, "", USE.NAMES = FALSE),
      types = vapply(columns, function(col) col$type, "", USE.NAMES = FALSE),
      values = unname(as.list(data)), flags = flags
    )
  })
  Filter(Negate(is.null), shown)
}
