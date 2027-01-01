# Ukuran mutu pengukuran dan struktural (F-02 sampai F-05, F-08).

rho_a <- function(weights, s) {
  products <- tcrossprod(weights)
  off_diagonal <- function(m) sum(weights * (m %*% weights)) - sum(weights^2 * diag(m))
  sum(weights^2)^2 * off_diagonal(s) / off_diagonal(products)
}

cronbach_alpha <- function(s) {
  k <- nrow(s)
  k / (k - 1) * (1 - sum(diag(s)) / sum(s))
}

composite_reliability <- function(loadings) {
  sum(loadings)^2 / (sum(loadings)^2 + sum(1 - loadings^2))
}

# Rasio heterotrait-monotrait dari korelasi mutlak (Henseler dkk., 2015).
# Konstruk satu indikator memakai korelasi monotrait = 1.
htmt_matrix <- function(r, model) {
  k <- lengths(model$block)
  between <- crossprod(model$outer, abs(r) %*% model$outer) / tcrossprod(k)
  within <- ifelse(k > 1, (diag(between) * k^2 - k) / (k * pmax(k - 1, 1)), 1)
  # Indikator yang sama sekali tidak berkorelasi membuat pembaginya nol. HTMT-nya
  # tak hingga, bukan kosong: konstruk itu tidak dapat dibedakan dari yang lain.
  within[within < 1e-12] <- 0
  ratio <- between / sqrt(tcrossprod(within))
  diag(ratio) <- NA
  formative <- model$mode == "formative"
  ratio[formative, ] <- NA
  ratio[, formative] <- NA
  dimnames(ratio) <- list(model$constructs, model$constructs)
  ratio
}

# Koefisien terkecil yang ditemukan dengan power tertentu: metode akar kuadrat
# terbalik (Kock & Hadaya, 2018) untuk uji dua sisi.
detectable_path <- function(n, level) (stats::qnorm(1 - (1 - level) / 2) + stats::qnorm(POWER)) / sqrt(n)

structural_model <- function(correlation, inner) {
  empty <- inner * NA
  coefficients <- inner * 0
  f2 <- vif <- empty
  endogenous <- colnames(inner)[colSums(inner) > 0]
  r2 <- stats::setNames(numeric(length(endogenous)), endogenous)
  for (target in endogenous) {
    source <- rownames(inner)[inner[, target] > 0]
    inverse <- solve_user(
      correlation[source, source, drop = FALSE], diag(length(source)),
      say(
        "The predictors of \"%s\" are perfectly collinear.",
        "Ada multikolinearitas sempurna antarprediktor konstruk \"%s\".", target
      )
    )
    beta <- drop(inverse %*% correlation[source, target])
    r2[target] <- sum(beta * correlation[source, target])
    coefficients[source, target] <- beta
    f2[source, target] <- (beta^2 / diag(inverse)) / (1 - r2[target])
    vif[source, target] <- diag(inverse)
  }
  identity <- diag(nrow(inner))
  total <- solve(identity - coefficients) - identity
  dimnames(total) <- dimnames(inner)
  list(paths = coefficients, r2 = r2, f2 = f2, vif = vif, total = total)
}

# VIF indikator di semua tingkat, urutannya mengikuti model$measured$item.
indicator_vif <- function(fit) {
  parts <- fit$model$measured$parts
  c(outer_vif(fit$r, fit$model), if (length(parts)) outer_vif(fit$lower$r, fit$lower$model)[unlist(fit$lower$model$indicators[parts])])
}

outer_vif <- function(r, model) {
  values <- lapply(model$block, function(rows) {
    if (length(rows) == 1) return(1)
    tryCatch(diag(solve(r[rows, rows])), error = function(e) rep(Inf, length(rows)))
  })
  stats::setNames(unlist(values), model$item)
}

# Korelasi konstruk yang tersirat oleh jalur: konstruk eksogen bebas
# berkorelasi, galat konstruk endogen tidak saling berkorelasi.
implied_correlation <- function(correlation, paths, model) {
  implied <- correlation
  done <- model$exogenous
  for (target in setdiff(model$order, model$exogenous)) {
    source <- names(which(model$inner[, target] > 0))
    covariance <- drop(paths[source, target] %*% implied[source, done, drop = FALSE])
    implied[target, done] <- implied[done, target] <- covariance
    done <- c(done, target)
  }
  implied
}

# SRMR (F-08). Dengan korelasi konstruk empiris hasilnya SRMR model jenuh;
# dengan implied_correlation() hasilnya SRMR model estimasi. Blok reflektif
# mengikuti model faktor bersama, blok formatif model komposit.
srmr <- function(r, loadings, correlation, model) {
  implied <- loadings %*% correlation %*% t(loadings)
  for (j in which(model$mode == "formative")) {
    rows <- model$block[[j]]
    implied[rows, rows] <- r[rows, rows]
  }
  diag(implied) <- 1
  sqrt(mean((r - implied)[lower.tri(r, diag = TRUE)]^2))
}
