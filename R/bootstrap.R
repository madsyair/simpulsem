#' Bootstrap model PLS-SEM
#'
#' Responden diambil ulang dengan pengembalian dan model diestimasi ulang
#' sepenuhnya. Interval kepercayaan memakai metode persentil; nilai p memakai
#' distribusi t dengan derajat bebas banyaknya sampel berhasil dikurangi satu.
#'
#' @param fit Hasil [estimate_pls()].
#' @param samples Banyaknya sampel bootstrap (100 sampai 10000).
#' @param level Tingkat kepercayaan interval.
#' @param seed Benih acak; benih yang sama memberi hasil yang sama.
#' @param progress Fungsi yang menerima angka 0 sampai 1.
#' @return Objek kelas `pls_bootstrap`.
#' @references Hair, J. F., Hult, G. T. M., Ringle, C. M., & Sarstedt, M.
#'   (2022). *A Primer on Partial Least Squares Structural Equation Modeling*
#'   (edisi ke-3). Sage.
#' @examples
#' contoh <- example_survey(100)
#' fit <- estimate_pls(contoh$data, contoh$model)
#' bootstrap_pls(fit, samples = 100)$tables$paths
#' @export
bootstrap_pls <- function(fit, samples = 5000, level = 0.95, seed = 123,
                          progress = function(share) NULL) {
  check_number(samples, "Banyaknya sampel bootstrap", 100, 10000, whole = TRUE)
  check_number(level, "Tingkat kepercayaan", 0.5, 0.999)
  check_number(seed, "Benih acak", 0, 1e9, whole = TRUE)
  original <- unlist(parameter_groups(fit))
  draws <- matrix(NA_real_, samples, length(original))
  with_seed(seed, for (b in seq_len(samples)) {
    rows <- sample.int(fit$n, replace = TRUE)
    draws[b, ] <- resample_parameters(fit, rows, length(original))
    if (b %% 50 == 0) progress(b / samples)
  })
  usable <- stats::complete.cases(draws)
  if (mean(usable) < 0.5) {
    stop_user("Lebih dari separuh sampel bootstrap gagal diestimasi. Periksa ukuran sampel dan model.")
  }
  draws <- draws[usable, , drop = FALSE]
  structure(
    list(tables = bootstrap_tables(fit, draws, level), samples = samples,
         failed = sum(!usable), level = level, seed = seed),
    class = "pls_bootstrap"
  )
}

# Sampel yang gagal (misalnya indikator menjadi konstan) menghasilkan NA dan
# dihitung oleh pemanggil.
resample_parameters <- function(fit, rows, size) {
  tryCatch({
    refit <- fit_matrix(fit$z[rows, , drop = FALSE], fit$model, fit$settings)
    if (refit$converged) unlist(parameter_groups(refit)) else rep(NA_real_, size)
  }, jalurpls_user_error = function(e) rep(NA_real_, size))
}

bootstrap_tables <- function(fit, draws, level) {
  groups <- parameter_groups(fit)
  group_of <- rep(names(groups), lengths(groups))
  tail <- (1 - level) / 2
  lapply(stats::setNames(nm = names(groups)), function(group) {
    columns <- which(group_of == group)
    estimate <- unname(groups[[group]])
    part <- draws[, columns, drop = FALSE]
    error <- apply(part, 2, stats::sd)
    limits <- apply(part, 2, stats::quantile, probs = c(tail, 1 - tail), names = FALSE)
    limits <- matrix(limits, nrow = 2)
    # Muatan konstruk satu indikator selalu 1 sehingga tidak punya galat baku.
    t_value <- ifelse(error < 1e-10, NA, estimate / error)
    data.frame(
      parameter = as.character(names(groups[[group]])), estimate = estimate,
      mean = colMeans(part), se = error, t = t_value,
      p = 2 * stats::pt(-abs(t_value), df = nrow(draws) - 1),
      lower = limits[1, ], upper = limits[2, ]
    )
  })
}
