# IPMA (F-14): importance (total effect tak baku) dan performance (rerata skor
# 0 sampai 100) setiap konstruk yang menuju satu konstruk tujuan.

# Sedikit jawaban di luar skala berarti salah ketik, bukan skala lain.
STRAY_SHARE <- 0.05

# Batas skala setiap indikator. Indikator yang memang berskala lain, misalnya
# umur, memakai batas dari datanya sendiri. `strays` berisi indikator dengan
# sedikit jawaban di luar skala; satu saja mengubah hasil, jadi IPMA ditahan.
ipma_ranges <- function(x, scale, given = NULL) {
  observed <- apply(x, 2, range, na.rm = TRUE)
  if (scale == "data") return(list(limits = observed, own = character(0), strays = character(0)))
  # Batas yang ditulis di tabel Variabel; yang belum diisi memakai datanya sendiri.
  chosen <- if (scale == "columns") {
    vapply(colnames(x), function(name) as.numeric(given[[name]] %||% observed[, name]), numeric(2))
  } else {
    matrix(as.numeric(strsplit(scale, "-", fixed = TRUE)[[1]]), 2, ncol(x), dimnames = list(NULL, colnames(x)))
  }
  outside <- observed[1, ] < chosen[1, ] | observed[2, ] > chosen[2, ]
  share <- colMeans(t(t(x) < chosen[1, ] | t(x) > chosen[2, ]), na.rm = TRUE)
  limits <- chosen
  limits[, outside] <- observed[, outside]
  blank <- if (scale == "columns") setdiff(colnames(x), names(given)) else character(0)
  list(blank = blank, limits = limits, own = colnames(x)[outside], strays = colnames(x)[share > 0 & share <= STRAY_SHARE])
}

ipma_reason <- function(fit) {
  if (is_corrected(fit)) return(say("IPMA needs construct scores, which PLSc does not provide. Choose PLS-SEM.",
                                    "IPMA memerlukan skor konstruk yang tidak tersedia pada PLSc. Pilih PLS-SEM."))
  if (!is.null(fit$model$interactions)) {
    say("IPMA is not available for models with interactions, because the effects then depend on the level of another construct.",
        "IPMA tidak tersedia untuk model dengan interaksi karena total effect-nya bergantung pada tingkat konstruk lain.")
  }
}

# Hasil: tabel per tujuan, konstruk dengan weight negatif, dan indikator yang
# memakai batasnya sendiri.
ipma_analysis <- function(fit, scale, limits = NULL) {
  if (identical(scale %||% "none", "none") || !is_usable(fit) || !is.null(ipma_reason(fit))) return(NULL)
  constructs <- fit$model$constructs
  x <- impute_mean(fit$raw)
  ranges <- ipma_ranges(fit$raw, scale, limits)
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
       own = ranges$own, blank = ranges$blank, scale = scale, performance = colMeans(scores), scores = scores)
}

# Rata-rata importance dan performance per konstruk tujuan: garis di peta dan
# batas prioritas.
ipma_averages <- function(table) if (nrow(table)) stats::aggregate(table[c("importance", "performance")], table["target"], mean)
