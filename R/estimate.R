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
  if (!inherits(model, "pls_model")) stop_user(say("`model` must come from pls_model().", "`model` harus dibuat dengan pls_model()."))
  check_choice(scheme, say("The weighting scheme", "Weighting scheme"), SCHEMES)
  prepared <- prepare_data(data, model, missing)
  fit <- fit_matrix(prepared$x, model, list(scheme = scheme, consistent = isTRUE(consistent)))
  fit$raw <- prepared$x
  fit$sample <- prepared[c("n_total", "n_used", "n_missing", "missing_share")]
  fit$settings$missing <- missing
  fit
}

# Inti estimasi; dipakai ulang oleh bootstrap dan PLSpredict. `x` boleh memuat
# NA, yang diganti dengan rerata sampel ini.
fit_matrix <- function(x, model, settings, reference = NULL) {
  scaled <- standardise(impute_mean(x))
  r <- crossprod(scaled$z) / (nrow(x) - 1)
  c(list(z = scaled$z), fit_correlation(r, nrow(x), model, settings, reference)) |>
    append(list(scaling = scaled[c("mean", "sd")])) |>
    structure(class = "pls_fit")
}

fit_correlation <- function(r, n, model, settings, reference = NULL) {
  outer <- outer_weights(r, model, settings$scheme, DEFAULT_MAX_ITERATIONS, DEFAULT_TOLERANCE, reference)
  weights <- outer$weights
  cross <- r %*% weights
  correlation <- crossprod(weights, cross)
  dimnames(cross) <- dimnames(weights) <- dimnames(model$outer)
  loadings <- cross * model$outer

  # Bootstrap PLS baku tidak memerlukan reliabilitas; melewatinya menghemat waktu.
  needed <- settings$consistent || is.null(reference)
  multi_reflective <- which(needed & model$mode == "reflective" & lengths(model$block) > 1)
  reliability <- vapply(multi_reflective, function(j) {
    rows <- model$block[[j]]
    rho_a(weights[rows, j], r[rows, rows])
  }, 0)
  if (settings$consistent) {
    corrected <- correct_attenuation(weights, loadings, correlation, reliability, model)
    loadings <- corrected$loadings
    correlation <- corrected$correlation
  }
  c(
    list(model = model, settings = settings, n = n, r = r, weights = weights, loadings = loadings,
         cross_loadings = cross, correlation = correlation, iterations = outer$iterations,
         converged = outer$converged, rho_a = reliability,
         reliability = if (is.null(reference)) reliability_table(r, loadings, reliability, model)),
    structural_model(correlation, model$inner)
  )
}

# Tanda bahwa solusi tidak sah secara statistik. PLS baku selalu sah karena
# korelasinya berasal dari skor nyata, sedangkan koreksi PLSc dapat menghasilkan
# korelasi yang mustahil. rho_A tidak dipakai dalam estimasi PLS baku.
admissibility_checks <- function(fit) {
  slack <- 1e-8
  eigenvalues <- eigen(fit$correlation, symmetric = TRUE, only.values = TRUE)$values
  c(
    not_positive = min(eigenvalues) < -slack,
    correlation = any(abs(fit$correlation) > 1 + slack),
    r2 = any(fit$r2 > 1 + slack | fit$r2 < -slack),
    loading = any(abs(fit$loadings) > 1 + slack),
    rho_a = fit$settings$consistent && any(fit$rho_a > 1 + slack)
  )
}

# Tanda yang membuat koefisien jalur sendiri mustahil. Sampel bootstrap hanya
# dibuang karena ini: membuang juga sampel dengan loading atau rho_A di atas 1
# akan mempersempit interval secara semu.
IMPOSSIBLE <- c("not_positive", "correlation", "r2")

inadmissible_reasons <- function(fit) {
  checks <- admissibility_checks(fit)
  texts <- c(
    not_positive = say("the construct correlation matrix is not positive definite",
                       "matriks korelasi konstruk tidak positive definite"),
    correlation = say("a construct correlation exceeds 1", "ada korelasi konstruk di atas 1"),
    r2 = say("an R\u00b2 value is outside the range 0 to 1", "ada R\u00b2 di luar rentang 0 sampai 1"),
    loading = say("a loading exceeds 1", "ada loading di atas 1"),
    rho_a = say("a rho_A value exceeds 1", "ada rho_A di atas 1")
  )
  unname(texts[names(checks)[checks]])
}

# Koreksi atenuasi PLSc (F-05). Korelasi terkoreksi di atas 1 berarti solusi
# tidak wajar dan dilaporkan, bukan dipotong diam-diam.
correct_attenuation <- function(weights, loadings, correlation, reliability, model) {
  if (any(!is.finite(reliability) | reliability <= 0)) {
    stop_user(say("PLSc cannot be used: rho_A is inadmissible for ", "PLSc tidak dapat dipakai: nilai rho_A tidak layak (inadmissible) pada "),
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

# Posisi setiap parameter. Dihitung sekali per model karena dipakai ribuan kali
# oleh bootstrap.
parameter_index <- function(model) {
  names <- model$constructs
  size <- length(names)
  label <- function(cells) path_label(names[cells[, 1]], names[cells[, 2]])
  edges <- which(model$inner > 0, arr.ind = TRUE, useNames = FALSE)
  walks <- solve(diag(size) - model$inner) - diag(size)
  reach <- which(walks > 0.5, arr.ind = TRUE, useNames = FALSE)
  pairs <- which(lower.tri(model$inner), arr.ind = TRUE, useNames = FALSE)
  reflective <- model$mode == "reflective"
  pairs <- pairs[reflective[pairs[, 1]] & reflective[pairs[, 2]], , drop = FALSE]
  list(
    edges = edges, reach = reach, pairs = pairs,
    cells = cbind(seq_along(model$item), rep(seq_len(size), lengths(model$block))),
    routes = lapply(model$routes, function(route) {
      position <- match(route, names)
      cbind(position[-length(position)], position[-1])
    }),
    labels = list(
      paths = label(edges), specific = vapply(model$routes, paste, "", collapse = ARROW),
      total = label(reach), loadings = model$item, weights = model$item,
      htmt = paste(names[pairs[, 2]], "<->", names[pairs[, 1]], recycle0 = TRUE)
    )
  )
}

# Nilai parameter per kelompok, urutannya mengikuti parameter_index()$labels.
parameter_values <- function(fit) {
  index <- fit$model$index
  list(
    paths = fit$paths[index$edges],
    specific = vapply(index$routes, function(route) prod(fit$paths[route]), 0),
    total = fit$total[index$reach],
    loadings = fit$loadings[index$cells],
    weights = fit$weights[index$cells],
    htmt = if (nrow(index$pairs)) htmt_matrix(fit$r, fit$model)[index$pairs] else numeric(0)
  )
}

parameter_groups <- function(fit) {
  Map(stats::setNames, parameter_values(fit), fit$model$index$labels)
}

#' @export
print.pls_fit <- function(x, ...) {
  cat(say("PLS-SEM: %d constructs, %d respondents\n", "PLS-SEM: %d konstruk, %d responden\n",
          length(x$model$constructs), x$n))
  cat(if (x$converged) say("Converged after %d iterations\n\n", "Konvergen setelah %d iterasi\n\n", as.integer(x$iterations))
      else say("DID NOT CONVERGE\n\n", "TIDAK KONVERGEN\n\n"))
  print(round(cbind(coefficient = parameter_groups(x)$paths), 3))
  cat("\nR-square:\n")
  print(round(x$r2, 3))
  invisible(x)
}
