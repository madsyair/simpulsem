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
  fit$rows <- prepared$rows
  fit$sample <- prepared[c("n_total", "n_used", "n_missing", "missing_share")]
  fit$settings$missing <- missing
  if (length(model$globals)) fit$globals <- global_answers(data, model)[prepared$rows, , drop = FALSE]
  fit
}

# Inti estimasi; dipakai ulang oleh bootstrap dan PLSpredict. `x` boleh memuat
# NA, yang diganti dengan rerata sampel ini.
#
# Tahapnya: komponen higher-order construct (bila ada), konstruk utama, lalu
# istilah interaksi (bila ada). `start` adalah hasil sampel asli; bobotnya
# menjadi titik awal iterasi.
fit_matrix <- function(x, model, settings, start = NULL) {
  lower <- NULL
  if (!is.null(model$lower)) {
    lower <- fit_matrix(x, model$lower, settings, start$lower)
    x <- cbind(x, construct_scores(lower))
  }
  x <- x[, model$item, drop = FALSE]
  scaled <- standardise(impute_mean(x))
  r <- crossprod(scaled$z) / (nrow(x) - 1)
  fit <- c(list(z = scaled$z), fit_correlation(r, nrow(x), model, settings, start$weights, lower))
  fit$scaling <- scaled[c("mean", "sd")]
  if (!is.null(model$interactions)) fit <- fit_interactions(fit)
  if (!is.null(lower)) {
    fit$lower <- lower
    fit$converged <- fit$converged && lower$converged
    fit$reliability <- rbind(fit$reliability, lower$reliability[intersect(rownames(lower$reliability), model$measured$parts), , drop = FALSE])
  }
  structure(fit, class = "pls_fit")
}

construct_scores <- function(fit) fit$z %*% fit$weights

# Tahap kedua two-stage approach (F-09): istilah interaksi adalah hasil kali
# skor konstruk baku. Hasil kali itu tidak dibakukan ulang, sehingga
# koefisiennya langsung menyatakan perubahan slope per 1 SD moderator.
# Pada PLSc, kovarians hasil kalinya dikoreksi lebih dahulu (F-29).
fit_interactions <- function(fit) {
  terms <- unique_terms(fit$model$interactions)
  nodes <- if (is_corrected(fit)) latent_products(fit, construct_scores(fit), terms) else observed_products(fit, terms)
  flat <- nodes$spread < sqrt(.Machine$double.eps)
  if (any(flat)) {
    stop_user(say("This interaction does not vary in the data: ", "Interaksi ini tidak bervariasi di data: "), quote_list(terms$term[flat]))
  }
  structural <- structural_model(nodes$correlation, fit$model$structure)
  structural$paths[terms$term, ] <- structural$paths[terms$term, ] / nodes$spread
  fit[names(structural)] <- structural
  fit$product_mean <- nodes$mean
  if (is_corrected(fit)) fit$node_correlation <- nodes$correlation
  fit
}

observed_products <- function(fit, terms) {
  scores <- construct_scores(fit)
  products <- term_products(scores, terms)
  spread <- apply(products, 2, stats::sd)
  # Istilah yang tidak bervariasi ditolak pemanggilnya dengan pesan yang jelas.
  correlation <- suppressWarnings(stats::cor(cbind(scores, products)))
  list(correlation = correlation, spread = spread, mean = colMeans(products))
}

fit_correlation <- function(r, n, model, settings, reference = NULL, lower = NULL) {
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
    corrected <- correct_attenuation(r, weights, loadings, reliability, model, lower)
    weights <- corrected$weights
    loadings <- corrected$loadings
    correlation <- corrected$correlation
  } else {
    corrected <- NULL
  }
  c(
    list(model = model, settings = settings, n = n, r = r, weights = weights, loadings = loadings,
         cross_loadings = cross, correlation = correlation, iterations = outer$iterations,
         converged = outer$converged, rho_a = reliability, quality = corrected$quality, reported_weights = corrected$reported,
         reliability = if (is.null(reference)) reliability_table(r, loadings, reliability, model)),
    structural_model(correlation, model$inner)
  )
}

# Hanya hasil yang korelasinya dikoreksi, yaitu PLSc, dapat menjadi mustahil.
# Metode lain tidak perlu mempunyai pengaturan `consistent`.
is_corrected <- function(fit) isTRUE(fit$settings$consistent)

# Tanda bahwa solusi tidak sah secara statistik. PLS baku selalu sah karena
# korelasinya berasal dari skor nyata, sedangkan koreksi PLSc dapat menghasilkan
# korelasi yang mustahil. rho_A tidak dipakai dalam estimasi PLS baku.
# Komponen higher-order construct dihitung lebih dulu, jadi solusinya ikut dinilai.
admissibility_checks <- function(fit) {
  checks <- level_checks(fit)
  if (is_corrected(fit) && !is.null(fit$lower)) checks | admissibility_checks(fit$lower) else checks
}

level_checks <- function(fit) {
  slack <- 1e-8
  correlation <- fit$node_correlation %||% fit$correlation
  eigenvalues <- eigen(correlation, symmetric = TRUE, only.values = TRUE)$values
  c(
    not_positive = min(eigenvalues) < -slack,
    correlation = any(abs(correlation) > 1 + slack),
    r2 = any(fit$r2 > 1 + slack | fit$r2 < -slack),
    loading = any(abs(fit$loadings) > 1 + slack),
    rho_a = is_corrected(fit) && any(fit$rho_a > 1 + slack)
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
  predictors <- colSums(fit$model$structure)[names(fit$r2)]
  1 - (1 - fit$r2) * (fit$n - 1) / (fit$n - predictors - 1)
}

# Nilai parameter per kelompok, urutannya mengikuti parameter_index()$labels.
parameter_values <- function(fit) {
  index <- fit$model$index
  values <- list(
    paths = fit$paths[index$edges],
    specific = vapply(index$routes, function(route) prod(fit$paths[route]), 0),
    total = fit$total[index$reach],
    loadings = c(fit$loadings[index$cells], fit$lower$loadings[index$lower_cells]),
    weights = c((fit$reported_weights %||% fit$weights)[index$cells], fit$lower$weights[index$lower_cells]),
    htmt = c(pair_values(fit, index$pairs), pair_values(fit$lower, index$lower_pairs)),
    slopes = simple_slopes(fit), differences = slope_differences(fit),
    moderated = moderated_indexes(fit), conditional = conditional_effects(fit)
  )
  if (is.null(fit$model$copula)) values else c(values, copula_parameters(fit$model, construct_scores(fit)))
}

pair_values <- function(fit, pairs) if (nrow(pairs)) htmt_matrix(fit$r, fit$model)[pairs] else numeric(0)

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

# Slope X terhadap Y saat moderator berada di -1 SD, rerata, dan +1 SD. Untuk
# quadratic effect: turunan b1 X + b2 X^2 di ketiga nilai X. Bila satu
# prediktor punya beberapa moderator, moderator lain dianggap di reratanya.
# Interaksi tiga arah punya empat slope, lihat three_way_slopes().
simple_slopes <- function(fit) {
  table <- fit$model$interactions
  if (is.null(table)) return(numeric(0))
  unlist(lapply(seq_len(nrow(table)), function(k) {
    if (!is.na(table$second[k])) return(three_way_slopes(fit, table[k, ]))
    multiplier <- if (table$predictor[k] == table$moderator[k]) 2 else 1
    fit$paths[table$predictor[k], table$target[k]] + SLOPE_LEVELS * multiplier * fit$paths[table$term[k], table$target[k]]
  }))
}

# Koefisien X, X × W, X × Z, dan X × W × Z terhadap Y.
three_way_coefficients <- function(fit, row) {
  nodes <- c(match(row$predictor, fit$model$nodes), interaction_node(fit$model, row$predictor, row$moderator, row$target),
             interaction_node(fit$model, row$predictor, row$second, row$target), match(row$term, fit$model$nodes))
  fit$paths[nodes, row$target]
}

# Slope X pada W dan Z sebesar +1 atau -1 SD, menurut urutan THREE_WAY_LEVELS:
# b1 + b4 W + b5 Z + b7 W Z (F-28; Dawson, 2014).
three_way_slopes <- function(fit, row) {
  as.vector(cbind(1, THREE_WAY_LEVELS, THREE_WAY_LEVELS[, 1] * THREE_WAY_LEVELS[, 2]) %*% three_way_coefficients(fit, row))
}

# Selisih keenam pasang slope itu; urutannya sama dengan SLOPE_PAIRS.
slope_differences <- function(fit) {
  table <- fit$model$interactions
  as.numeric(unlist(lapply(which(is_three_way(table %||% list(second = NULL))), function(k) {
    slopes <- three_way_slopes(fit, table[k, ])
    slopes[SLOPE_PAIRS[1, ]] - slopes[SLOPE_PAIRS[2, ]]
  })))
}

# Koefisien setiap ruas rute dan perubahannya per 1 SD moderator (F-25).
route_slopes <- function(fit, m) {
  change <- fit$paths[cbind(m$terms, m$to)]
  list(base = fit$paths[cbind(m$from, m$to)], change = ifelse(is.na(m$terms), 0, change))
}

# Index of moderated mediation: perubahan indirect effect per 1 SD moderator.
moderated_indexes <- function(fit) {
  vapply(Filter(function(m) m$linear, fit$model$index$moderated), function(m) {
    slopes <- route_slopes(fit, m)
    prod(ifelse(is.na(m$terms), slopes$base, slopes$change))
  }, 0)
}

# Index sebuah rute ketika moderator di ruas lain berada di -1 SD, rerata, dan +1 SD,
# atau pada `levels`.
index_at <- function(fit, m, other, levels = SLOPE_LEVELS) {
  terms <- vapply(seq_along(m$from), function(k) {
    interaction_node(fit$model, fit$model$nodes[m$from[k]], other, fit$model$nodes[m$to[k]])
  }, 0L)
  slopes <- route_slopes(fit, m)
  shift <- ifelse(is.na(terms), 0, fit$paths[cbind(terms, m$to)])
  vapply(levels, function(level) prod(ifelse(is.na(m$terms), slopes$base + level * shift, slopes$change)), 0)
}

# Indirect effect saat moderator di -1 SD, rerata, dan +1 SD; moderator lain di reratanya.
conditional_effects <- function(fit) {
  as.numeric(unlist(lapply(fit$model$index$moderated, function(m) effect_at(fit, m, SLOPE_LEVELS))))
}

effect_at <- function(fit, m, levels) {
  slopes <- route_slopes(fit, m)
  vapply(levels, function(level) prod(slopes$base + level * slopes$change), 0)
}

# Skor kedua kelompok bila konstruk diukur satu indikator bernilai dua (misalnya
# 0/1); selain itu NULL. Pada konstruk seperti itu -1 SD dan +1 SD tidak ada.
two_levels <- function(fit, name) {
  item <- fit$model$indicators[[name]]
  if (length(item) != 1) return(NULL)
  # Dari data mentah: missing value yang diganti rerata bukan nilai ketiga.
  values <- sort(unique(fit$raw[, item]))
  if (length(values) != 2) return(NULL)
  sort((values - fit$scaling$mean[[item]]) / fit$scaling$sd[[item]] * fit$weights[item, name])
}

is_usable <- function(fit) fit$converged && !length(inadmissible_reasons(fit))
