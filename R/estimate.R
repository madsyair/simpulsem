DEFAULT_MAX_ITERATIONS <- 3000
DEFAULT_TOLERANCE <- 1e-7

#' Mengestimasi model PLS-SEM
#'
#' @param data `data.frame` berisi indikator angka.
#' @param model Hasil [pls_model()].
#' @param scheme Skema bobot dalam: `"path"`, `"factor"`, atau `"centroid"`.
#' @param consistent `TRUE` untuk PLS konsisten (PLSc). Koreksi hanya berlaku
#'   bagi konstruk reflektif dengan dua indikator atau lebih.
#' @param missing `"mean"` mengganti nilai kosong dengan rerata indikator;
#'   `"casewise"` membuang responden yang jawabannya tidak lengkap.
#' @return Objek kelas `pls_fit`.
#' @references
#' Lohmoller, J.-B. (1989). *Latent Variable Path Modeling with Partial Least
#' Squares*. Physica.
#'
#' Dijkstra, T. K., & Henseler, J. (2015). Consistent partial least squares
#' path modeling. *MIS Quarterly*, 39(2), 297-316.
#' @examples
#' contoh <- example_survey()
#' fit <- estimate_pls(contoh$data, contoh$model)
#' fit
#' @export
estimate_pls <- function(data, model, scheme = "path", consistent = FALSE, missing = "mean") {
  if (!inherits(model, "pls_model")) stop_user("`model` harus dibuat dengan pls_model().")
  check_choice(scheme, "Skema bobot", c("path", "factor", "centroid"))
  prepared <- prepare_data(data, model, missing)
  fit <- fit_matrix(prepared$x, model, list(scheme = scheme, consistent = isTRUE(consistent)))
  fit$sample <- prepared[c("n_total", "n_used", "n_missing")]
  fit$settings$missing <- missing
  fit
}

# Inti estimasi untuk matriks tanpa nilai kosong; dipakai ulang oleh bootstrap
# dan PLSpredict.
fit_matrix <- function(x, model, settings) {
  scaled <- standardise(x)
  r <- crossprod(scaled$z) / (nrow(x) - 1)
  outer <- outer_weights(r, model, settings$scheme, DEFAULT_MAX_ITERATIONS, DEFAULT_TOLERANCE)
  weights <- outer$weights
  cross <- r %*% weights
  correlation <- crossprod(weights, cross)
  dimnames(cross) <- dimnames(weights) <- dimnames(model$outer)
  loadings <- cross * model$outer

  multi_reflective <- model$mode == "reflective" & lengths(model$block) > 1
  reliability <- vapply(which(multi_reflective), function(j) {
    rows <- model$block[[j]]
    rho_a(weights[rows, j], r[rows, rows])
  }, 0)
  if (settings$consistent) {
    corrected <- correct_attenuation(weights, loadings, correlation, reliability, model)
    loadings <- corrected$loadings
    correlation <- corrected$correlation
  }
  structural <- structural_model(correlation, model$inner)

  structure(
    c(
      list(model = model, settings = settings, n = nrow(x), scaling = scaled[c("mean", "sd")],
           z = scaled$z, r = r, weights = weights, loadings = loadings, cross_loadings = cross,
           correlation = correlation, iterations = outer$iterations, converged = outer$converged,
           reliability = reliability_table(r, loadings, reliability, model)),
      structural
    ),
    class = "pls_fit"
  )
}

# Koreksi atenuasi PLSc (F-05). Korelasi terkoreksi di atas 1 berarti solusi
# tidak wajar dan dilaporkan, bukan dipotong diam-diam.
correct_attenuation <- function(weights, loadings, correlation, reliability, model) {
  if (any(!is.finite(reliability) | reliability <= 0)) {
    stop_user("PLSc tidak dapat dipakai: reliabilitas rho_A tidak wajar pada ",
              quote_list(names(reliability)[!is.finite(reliability) | reliability <= 0]), ".")
  }
  quality <- stats::setNames(rep(1, length(model$constructs)), model$constructs)
  quality[names(reliability)] <- reliability
  correlation <- correlation / sqrt(tcrossprod(quality))
  diag(correlation) <- 1
  for (name in names(reliability)) {
    rows <- model$block[[name]]
    w <- weights[rows, name]
    loadings[rows, name] <- w * sqrt(quality[[name]]) / sum(w^2)
  }
  list(loadings = loadings, correlation = correlation)
}

reliability_table <- function(r, loadings, rho, model) {
  values <- vapply(names(rho), function(name) {
    rows <- model$block[[name]]
    l <- loadings[rows, name]
    c(alpha = cronbach_alpha(r[rows, rows]), rho_a = rho[[name]],
      rho_c = composite_reliability(l), ave = mean(l^2))
  }, numeric(4))
  t(matrix(values, nrow = 4, dimnames = list(c("alpha", "rho_a", "rho_c", "ave"), names(rho))))
}

adjusted_r2 <- function(fit) {
  predictors <- colSums(fit$model$inner)[names(fit$r2)]
  1 - (1 - fit$r2) * (fit$n - 1) / (fit$n - predictors - 1)
}

# Parameter sebagai vektor bernama per kelompok; susunannya sama untuk setiap
# sampel sehingga dapat ditumpuk oleh bootstrap.
parameter_groups <- function(fit) {
  model <- fit$model
  edges <- which(model$inner > 0, arr.ind = TRUE)
  reach <- which(solve(diag(nrow(model$inner)) - model$inner) - diag(nrow(model$inner)) > 0,
                 arr.ind = TRUE)
  label <- function(index) {
    path_label(model$constructs[index[, 1]], model$constructs[index[, 2]])
  }
  cells <- cbind(seq_along(model$item), rep(seq_along(model$block), lengths(model$block)))
  pairs <- which(lower.tri(fit$correlation), arr.ind = TRUE)
  htmt <- stats::setNames(
    htmt_matrix(fit$r, model)[pairs],
    paste(model$constructs[pairs[, 2]], "<->", model$constructs[pairs[, 1]])
  )
  list(
    paths = stats::setNames(fit$paths[edges], label(edges)),
    specific = stats::setNames(
      vapply(model$routes, function(route) {
        prod(fit$paths[cbind(route[-length(route)], route[-1])])
      }, 0),
      vapply(model$routes, paste, "", collapse = ARROW)
    ),
    total = stats::setNames(fit$total[reach], label(reach)),
    loadings = stats::setNames(fit$loadings[cells], model$item),
    weights = stats::setNames(fit$weights[cells], model$item),
    htmt = htmt[!is.na(htmt)]
  )
}

#' @export
print.pls_fit <- function(x, ...) {
  cat("Model PLS-SEM:", length(x$model$constructs), "konstruk,", x$n, "responden\n")
  cat(if (x$converged) "Konvergen" else "TIDAK KONVERGEN", "setelah", x$iterations, "iterasi\n\n")
  print(round(cbind(koefisien = parameter_groups(x)$paths), 3))
  cat("\nR2:\n")
  print(round(x$r2, 3))
  invisible(x)
}
