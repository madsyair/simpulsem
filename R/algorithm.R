# Algoritma PLS pada matriks korelasi indikator (F-01).
# Dikembangkan dari engine/core.R milik PLS Studio (Nicholas Martin, GPL-3).
# Bekerja pada matriks korelasi membuat bootstrap ribuan kali tetap cepat.

unit_variance <- function(weights, r) {
  scale_columns(weights, 1 / sqrt(colSums(weights * (r %*% weights))))
}

# Bobot dalam (inner weights) untuk ketiga skema baku.
inner_weights <- function(correlation, inner, scheme) {
  adjacent <- inner + t(inner)
  switch(scheme,
    path = path_weights(correlation, inner),
    factor = correlation * adjacent,
    centroid = sign(correlation) * adjacent,
    stop("Skema bobot tidak dikenal: ", scheme)
  )
}

# Pendahulu diberi bobot regresi, penerus diberi bobot korelasi.
path_weights <- function(correlation, inner) {
  weights <- correlation * (inner + t(inner))
  for (target in which(colSums(inner) > 0)) {
    source <- which(inner[, target] > 0)
    if (length(source) == 1) next # bobot regresi satu prediktor = korelasinya
    weights[source, target] <- solve_user(
      correlation[source, source, drop = FALSE], correlation[source, target],
      say(
        "The predictors of \"%s\" are perfectly collinear.",
        "Ada multikolinearitas sempurna antarprediktor konstruk \"%s\".", colnames(inner)[target]
      )
    )
  }
  weights
}

solve_user <- function(a, b, message) {
  tryCatch(solve(a, b), error = function(e) stop_user(message))
}

# `reference` adalah bobot sampel asli, yang dipakai bootstrap sebagai titik
# awal supaya iterasinya lebih sedikit. Bobot itu sengaja tidak dipakai untuk
# menentukan tanda: menyamakan tanda dengan sampel asli membuat jalur yang
# sebenarnya nol terlalu sering tampak didukung data (F-06).
outer_weights <- function(r, model, scheme, max_iterations, tolerance, reference = NULL) {
  formative <- which(model$mode == "formative")
  weights <- unit_variance(reference %||% model$outer, r)
  converged <- FALSE
  iteration <- 0
  while (!converged && iteration < max_iterations) {
    iteration <- iteration + 1
    cross <- r %*% weights
    inner <- inner_weights(crossprod(weights, cross), model$inner, scheme)
    updated <- (cross %*% inner) * model$outer
    for (j in formative) {
      rows <- model$block[[j]]
      updated[rows, j] <- solve_user(
        r[rows, rows, drop = FALSE], updated[rows, j],
        say(
          "The indicators of \"%s\" are perfectly collinear.",
          "Ada multikolinearitas sempurna antarindikator konstruk \"%s\".", model$constructs[j]
        )
      )
    }
    updated <- unit_variance(updated, r)
    change <- max(abs(updated - weights))
    if (!is.finite(change)) stop_user(say("The PLS algorithm failed numerically.", "Algoritma PLS gagal secara numerik."))
    weights <- updated
    converged <- change < tolerance
  }
  list(weights = orient(weights, r, model$outer), iterations = iteration, converged = converged)
}

# Tanda konstruk tidak teridentifikasi. Skor diarahkan agar berkorelasi positif
# dengan jumlah indikatornya, baik pada sampel asli maupun pada bootstrap.
orient <- function(weights, r, outer) {
  direction <- sign(colSums(outer * (r %*% weights)))
  direction[direction == 0] <- 1
  scale_columns(weights, direction)
}
