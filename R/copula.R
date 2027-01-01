# Gaussian copula (F-22): memeriksa apakah sebuah prediktor berkaitan dengan
# galat persamaannya (endogenitas), tanpa variabel instrumen.

# Nilai kritis 5% uji Anderson-Darling bila mean dan SD ditaksir (Stephens, 1986).
ANDERSON_CRITICAL <- 0.752
# Kekuatan uji paling sedikit 80% menurut simulasi Becker dkk. (2022).
ANDERSON_POWER <- 18.964
ANDERSON_POWER_LARGE <- 15.159
COPULA_LARGE_SAMPLE <- 1000
# Pada sampel yang lebih kecil, simulasi itu tidak menemukan kekuatan yang cukup.
COPULA_SMALL_SAMPLE <- 200
# Ambang sendiri (lihat F-22): dengan nilai yang lebih sedikit, skor tidak cukup
# rapat untuk dianggap variabel kontinu.
COPULA_MIN_VALUES <- 10

anderson_darling <- function(x) {
  n <- length(x)
  p <- stats::pnorm(sort((x - mean(x)) / stats::sd(x)))
  p <- pmin(pmax(p, 1e-300), 1 - 1e-16)
  -n - mean((2 * seq_len(n) - 1) * (log(p) + log(1 - rev(p))))
}

# Suku copula dengan ECDF yang disesuaikan (Liengaard dkk., 2025).
copula_term <- function(x) {
  n <- length(x)
  stats::qnorm(1 / (2 * n) + (n - 1) / n * rank(x, ties.method = "max") / n)
}

# Satu persamaan dengan satu prediktor yang dicurigai. Hasilnya koefisien jalur
# terkoreksi dan koefisien suku copula yang dibakukan.
copula_regression <- function(scores, predictors, suspect, target) {
  terms <- apply(scores[, predictors, drop = FALSE], 2, copula_term)
  terms <- terms - rep(colMeans(terms), each = nrow(terms))
  # Bagian suku copula yang tidak dijelaskan oleh suku prediktor lain.
  others <- setdiff(predictors, suspect)
  own <- terms[, suspect]
  if (length(others)) own <- stats::lm.fit(terms[, others, drop = FALSE], own)$residuals
  own <- own / stats::sd(own)
  fitted <- stats::lm.fit(cbind(1, scores[, predictors, drop = FALSE], own), scores[, target])$coefficients
  c(path = fitted[[1 + match(suspect, predictors)]], term = fitted[[length(fitted)]])
}

copula_wanted <- function(settings) isTRUE(settings$copula)

# Jalur yang dapat diperiksa dan alasan jalur lain dilewati. Ditetapkan sekali
# dari sampel asli, lalu dipakai di semua sampel bootstrap.
copula_plan <- function(fit) {
  model <- fit$model
  scores <- fit$z %*% fit$weights
  edges <- which(model$inner > 0, arr.ind = TRUE, useNames = FALSE)
  from <- model$constructs[edges[, 1]]
  to <- model$constructs[edges[, 2]]
  statistic <- vapply(from, function(name) anderson_darling(scores[, name]), 0, USE.NAMES = FALSE)
  values <- vapply(from, function(name) length(unique(round(scores[, name], 8))), 0L, USE.NAMES = FALSE)
  adjusted <- statistic * (1 + 0.75 / fit$n + 2.25 / fit$n^2)
  reason <- ifelse(to %in% model$interactions$target, "interaction",
                   ifelse(values < COPULA_MIN_VALUES, "discrete", ifelse(adjusted <= ANDERSON_CRITICAL, "normal", "")))
  data.frame(from = from, to = to, statistic = statistic, reason = reason,
             strong = fit$n > COPULA_SMALL_SAMPLE &
               (statistic > ANDERSON_POWER | (fit$n > COPULA_LARGE_SAMPLE & statistic > ANDERSON_POWER_LARGE)))
}

# Menambahkan parameter copula ke model sehingga ikut dihitung di setiap sampel.
with_copula <- function(fit) {
  plan <- copula_plan(fit)
  fit$model$copula <- plan
  tested <- plan[plan$reason == "", ]
  # Tanpa jalur yang layak tidak ada parameter tambahan; path_label() atas vektor kosong memberi satu label.
  if (!nrow(tested)) return(fit)
  label <- path_label(tested$from, tested$to)
  fit$model$index$labels$corrected <- label
  fit$model$index$labels$copula <- label
  fit
}

copula_parameters <- function(model, scores) {
  tested <- model$copula[model$copula$reason == "", ]
  if (!nrow(tested)) return(NULL)
  values <- vapply(seq_len(nrow(tested)), function(k) {
    predictors <- model$constructs[model$inner[, tested$to[k]] > 0]
    copula_regression(scores, predictors, tested$from[k], tested$to[k])
  }, numeric(2))
  values <- matrix(values, nrow = 2)
  list(corrected = values[1, ], copula = values[2, ])
}
