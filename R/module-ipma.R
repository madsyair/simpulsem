# Modul IPMA (F-14): importance (total effect tak baku) dan performance
# (rerata skor 0 sampai 100) setiap konstruk yang menuju satu konstruk tujuan.

# "none" berarti tidak ditampilkan; "data" memakai nilai terkecil dan terbesar
# yang muncul di data; selain itu batas skala jawaban kuesioner.
IPMA_SCALES <- c("none", "data", "1-4", "1-5", "1-6", "1-7", "1-10", "0-10")

# Sedikit jawaban di luar skala berarti salah ketik, bukan skala lain.
STRAY_SHARE <- 0.05

# Batas skala setiap indikator. Indikator yang memang berskala lain, misalnya
# umur, memakai batas dari datanya sendiri. `strays` berisi indikator dengan
# sedikit jawaban di luar skala; satu saja mengubah hasil, jadi IPMA ditahan.
ipma_ranges <- function(x, scale) {
  observed <- apply(x, 2, range, na.rm = TRUE)
  if (scale == "data") return(list(limits = observed, own = character(0), strays = character(0)))
  chosen <- as.numeric(strsplit(scale, "-", fixed = TRUE)[[1]])
  outside <- observed[1, ] < chosen[1] | observed[2, ] > chosen[2]
  share <- colMeans(x < chosen[1] | x > chosen[2], na.rm = TRUE)
  limits <- matrix(chosen, 2, ncol(x), dimnames = list(NULL, colnames(x)))
  limits[, outside] <- observed[, outside]
  list(limits = limits, own = colnames(x)[outside], strays = colnames(x)[share > 0 & share <= STRAY_SHARE])
}

ipma_reason <- function(fit) {
  if (fit$settings$consistent) return(say("IPMA needs construct scores, which PLSc does not provide. Choose PLS-SEM.",
                                          "IPMA memerlukan skor konstruk yang tidak tersedia pada PLSc. Pilih PLS-SEM."))
  if (!is.null(fit$model$interactions)) {
    say("IPMA is not available for models with interactions, because the effects then depend on the level of another construct.",
        "IPMA tidak tersedia untuk model dengan interaksi karena total effect-nya bergantung pada tingkat konstruk lain.")
  }
}

# Hasil: tabel per tujuan, konstruk dengan weight negatif, dan indikator yang
# memakai batasnya sendiri.
ipma_analysis <- function(fit, scale) {
  if (scale == "none" || !is_usable(fit) || !is.null(ipma_reason(fit))) return(NULL)
  constructs <- fit$model$constructs
  x <- impute_mean(fit$raw)
  ranges <- ipma_ranges(fit$raw, scale)
  if (length(ranges$strays)) return(list(table = data.frame(), strays = ranges$strays, scale = scale))
  weights <- composite_weights(fit)[, constructs, drop = FALSE]
  negative <- constructs[colSums(weights < 0) > 0]
  limits <- ranges$limits[, rownames(weights), drop = FALSE]
  rescaled <- scale_columns(x[, rownames(weights), drop = FALSE] - rep(limits[1, ], each = nrow(x)), 100 / (limits[2, ] - limits[1, ]))
  # Weight mengikuti satuan 0 sampai 100, supaya skor tetap di rentang itu.
  unit <- weights / apply(rescaled, 2, stats::sd)
  unit <- scale_columns(unit, 1 / colSums(unit))
  scores <- rescaled %*% unit
  spread <- apply(scores, 2, stats::sd)
  total <- fit$total[constructs, constructs, drop = FALSE]
  reach <- fit$model$index$reach
  reach <- reach[!constructs[reach[, 1]] %in% negative & !constructs[reach[, 2]] %in% negative, , drop = FALSE]
  table <- data.frame(
    target = constructs[reach[, 2]], construct = constructs[reach[, 1]],
    importance = total[reach] * spread[reach[, 2]] / spread[reach[, 1]], performance = colMeans(scores)[reach[, 1]], row.names = NULL
  )
  list(table = table[order(match(table$target, fit$model$order), -table$importance), ], negative = negative,
       own = ranges$own, scale = scale, performance = colMeans(scores))
}

ipma_tables <- function() {
  list(ipma = list(
    title = "Importance-performance map (IPMA)",
    note = say(
      paste("Importance: the predicted change in the target score when the construct score is 1 point higher",
            "(unstandardized total effect, so it differs from the Total effects table).",
            "Performance: the average score on a scale of 0 to 100. These are associations in your data, not guaranteed effects of an action."),
      paste("Importance: perubahan skor tujuan menurut model bila skor konstruk itu 1 poin lebih tinggi (unstandardized",
            "total effect, jadi berbeda dari tabel Total effects).",
            "Performance: rata-rata skor pada skala 0 sampai 100. Angka ini adalah hubungan di data Anda, bukan jaminan hasil suatu tindakan.")
    ),
    columns = list(target = column(say("Target construct", "Konstruk tujuan"), "text"), construct = construct_column(),
                   importance = column("Importance"), performance = column("Performance"))
  ))
}

# Rata-rata importance dan performance per konstruk tujuan: garis di peta dan
# batas prioritas.
ipma_averages <- function(table) if (nrow(table)) stats::aggregate(table[c("importance", "performance")], table["target"], mean)

# Konstruk yang lebih penting tetapi performance-nya lebih rendah dari rata-rata.
# Hanya hubungan positif yang dihitung: pada hubungan negatif, skor yang lebih
# tinggi justru terkait skor tujuan yang lebih rendah. Bila ada bootstrap, total
# effect-nya juga harus signifikan.
ipma_priorities <- function(table, bootstrap = NULL) {
  averages <- ipma_averages(table)
  total <- bootstrap$tables$total
  certain <- is.null(total) | !includes_zero(total)[match(path_label(table$construct, table$target), total$parameter)]
  table$eligible <- table$importance > 0 & certain
  priority <- lapply(split(table, factor(table$target, unique(table$target))), function(rows) {
    average <- averages[averages$target == rows$target[1], ]
    rows$construct[rows$eligible & rows$importance > average$importance & rows$performance < average$performance]
  })
  named <- priority[lengths(priority) > 0]
  if (!length(named)) {
    return(say("No construct with a clear positive total effect is both more important and lower in performance than average.",
               "Tidak ada konstruk dengan total effect positif yang jelas yang sekaligus lebih penting dan lebih rendah performance-nya dari rata-rata."))
  }
  say("More important than average but performing below average: %s. These are the first candidates to discuss for improvement.",
      "Lebih penting dari rata-rata tetapi performance-nya di bawah rata-rata: %s. Inilah kandidat pertama untuk dibahas perbaikannya.",
      paste(sprintf("%s (%s %s)", vapply(named, quote_list, ""), say("for", "untuk"), quote_each(names(named))), collapse = "; "))
}

ipma_notes <- function(ipma) {
  c(
    if (ipma$scale == "data") {
      say(paste("The 0 to 100 scale uses the lowest and highest answers in your data.",
                "If nobody chose the ends of the scale, choose the answer scale in the settings."),
          paste("Skala 0 sampai 100 memakai jawaban terendah dan tertinggi di data Anda.",
                "Bila tidak ada yang memilih ujung skala, pilih skala jawabannya di pengaturan."))
    },
    if (length(ipma$own)) {
      say("These indicators go beyond the chosen scale, so the range in the data was used: %s.",
          "Indikator ini melampaui skala yang dipilih, jadi dipakai rentang di data: %s.", quote_list(ipma$own))
    },
    if (length(ipma$negative)) {
      say("Not included because an indicator weight is negative: %s. Check the direction of its indicators, or remove an indicator whose weight is not significant.",
          "Tidak disertakan karena ada weight indikator yang negatif: %s. Periksa arah indikatornya, atau hapus indikator yang weight-nya tidak signifikan.",
          quote_list(ipma$negative))
    }
  )
}

judge_ipma <- function(result) {
  ipma <- result$ipma
  if (is.null(ipma)) {
    reason <- if (!identical(result$ipma_scale %||% "none", "none")) ipma_reason(result$fit)
    return(if (!is.null(reason)) list(finding("info", say("IPMA is not available", "IPMA tidak tersedia"), reason)) else list())
  }
  if (length(ipma$strays)) {
    return(list(finding("warn", say("IPMA is not shown", "IPMA tidak ditampilkan"), say(
      "A few answers lie outside the chosen scale in %s, which often means a typing error. Fix the data or choose another scale.",
      "Ada sedikit jawaban di luar skala yang dipilih pada %s, yang sering berarti salah ketik. Perbaiki datanya atau pilih skala lain.",
      quote_list(ipma$strays)
    ))))
  }
  text <- c(if (result$sound && nrow(ipma$table)) ipma_priorities(ipma$table, result$bootstrap), ipma_notes(ipma))
  list(finding(if (length(ipma$negative) || length(ipma$own)) "warn" else "info", "Importance-performance map (IPMA)",
               paste(text, collapse = " "), if (nrow(ipma$table)) "ipma"))
}

ipma_module <- function() {
  module("ipma", "structural", tables = ipma_tables, data = function(result) list(ipma = result$ipma$table), findings = judge_ipma)
}
