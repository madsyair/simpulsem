# Hitungan untuk pemeriksaan asumsi (F-15, F-19, F-20). Penilaiannya ada di
# module-assumptions.R.

# Full collinearity VIF (F-19; Kock, 2015): setiap konstruk diregresikan pada
# semua konstruk lain. Memakai korelasi skor komposit, juga pada PLSc.
# Dengan kurang dari tiga responden per konstruk, R-square tinggi muncul dengan
# sendirinya, jadi tidak dihitung.
full_collinearity <- function(fit) {
  if (fit$n < 3 * length(fit$model$constructs)) return(stats::setNames(rep(NA_real_, ncol(construct_scores(fit))), colnames(construct_scores(fit))))
  r <- stats::cor(construct_scores(fit))
  tryCatch(diag(solve(r)), error = function(e) stats::setNames(rep(Inf, nrow(r)), rownames(r)))
}

# Uji linearitas per konstruk endogen (F-20; Ramsey, 1969; Sarstedt dkk., 2020):
# apakah kuadrat prediktor menambah penjelasan di atas persamaan yang sekarang.
# Hipotesis nolnya hubungan linear. Kuadrat yang sudah ada di model, atau yang
# tidak menambah informasi (prediktor dua nilai), dilewati.
linearity_tests <- function(fit) {
  model <- fit$model
  scores <- construct_scores(fit)
  terms <- model$interactions[!duplicated(model$interactions$term), ]
  products <- vapply(seq_len(NROW(terms)), function(k) scores[, terms$predictor[k]] * scores[, terms$moderator[k]], numeric(fit$n))
  nodes <- cbind(scores, matrix(products, fit$n, dimnames = list(NULL, terms$term)))
  targets <- colnames(model$structure)[colSums(model$structure) > 0]
  p <- vapply(targets, function(target) {
    source <- rownames(model$structure)[model$structure[, target] > 0]
    linear <- cbind(1, nodes[, source, drop = FALSE])
    full <- cbind(linear, scores[, intersect(source, colnames(scores)), drop = FALSE]^2)
    before <- stats::lm.fit(linear, scores[, target])
    after <- stats::lm.fit(full, scores[, target])
    added <- after$rank - before$rank
    left <- fit$n - after$rank
    if (added < 1 || left < 1) return(NA_real_)
    gain <- sum(before$residuals^2) - sum(after$residuals^2)
    stats::pf(gain / added / (sum(after$residuals^2) / left), added, left, lower.tail = FALSE)
  }, 0)
  # Satu keputusan untuk seluruh model, jadi p value disesuaikan (Holm).
  stats::p.adjust(p, "holm")
}

# Skewness dan excess kurtosis dengan koreksi sampel (F-15); sama dengan
# shape() di app/js/checks.js.
sample_shape <- function(x) {
  x <- x[!is.na(x)]
  n <- length(x)
  m <- function(k) mean((x - mean(x))^k)
  if (n < 4 || m(2) == 0) return(c(skewness = NA, kurtosis = NA))
  c(skewness = sqrt(n * (n - 1)) / (n - 2) * m(3) / m(2)^1.5,
    kurtosis = (n - 1) / ((n - 2) * (n - 3)) * ((n + 1) * (m(4) / m(2)^2 - 3) + 6))
}
