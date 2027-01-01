# Banyaknya sampel per potongan. Setiap potongan punya aliran acak sendiri,
# jadi hasil tidak bergantung pada banyaknya inti yang dipakai. Mengubah angka
# ini mengubah hasil untuk benih yang sama.
CHUNK_SIZE <- 100

DRAW_OK <- 0
DRAW_FAILED <- 1
DRAW_INADMISSIBLE <- 2
DRAW_IMPROPER <- 3 # dipakai, tetapi loading atau rho_A di atas 1

#' Bootstrap model PLS-SEM
#'
#' Responden diambil ulang dengan pengembalian dan model diestimasi ulang
#' sepenuhnya, termasuk penggantian nilai kosong. Tanda konstruk
#' ditentukan oleh jumlah indikatornya di setiap sampel. Interval kepercayaan memakai metode persentil; nilai p
#' memakai pendekatan t dan karena itu dapat sedikit berbeda dari kesimpulan
#' interval.
#'
#' @param fit Hasil [estimate_pls()].
#' @param samples Banyaknya sampel bootstrap (100 sampai 10000).
#' @param level Tingkat kepercayaan interval.
#' @param seed Benih acak; benih yang sama memberi hasil yang sama berapa pun
#'   `cores`.
#' @param cores Banyaknya inti prosesor.
#' @return Objek kelas `pls_bootstrap`.
#' @references Hair, J. F., Hult, G. T. M., Ringle, C. M., & Sarstedt, M.
#'   (2022). *A Primer on Partial Least Squares Structural Equation Modeling*
#'   (edisi ke-3). Sage.
#' @examples
#' contoh <- example_survey(100)
#' fit <- estimate_pls(contoh$data, contoh$model)
#' bootstrap_pls(fit, samples = 100)$tables$paths
#' @export
bootstrap_pls <- function(fit, samples = 5000, level = 0.95, seed = 123, cores = 1) {
  check_bootstrap(samples, level, seed)
  check_number(cores, say("The number of cores", "Jumlah core"), 1, 1024, whole = TRUE)
  force(fit) # proses lain tidak dapat melihat variabel pemanggil
  sizes <- chunk_sizes(samples)
  chunks <- seq_along(sizes)
  draws <- run_parallel(chunks, function(chunk) bootstrap_chunk(fit, chunk, sizes[chunk], seed), cores)
  bootstrap_summary(fit, do.call(rbind, draws), level, seed)
}

run_parallel <- function(items, run, cores) {
  if (cores <= 1 || length(items) < 2) return(lapply(items, run))
  cluster <- parallel::makeCluster(min(cores, length(items)))
  on.exit(parallel::stopCluster(cluster))
  parallel::parLapply(cluster, items, run)
}

check_bootstrap <- function(samples, level, seed) {
  check_number(samples, say("The number of bootstrap samples", "Jumlah bootstrap sample"), 100, 10000, whole = TRUE)
  check_number(level, say("The confidence level", "Confidence level"), 0.5, 0.999)
  check_number(seed, say("The random seed", "Random seed"), 0, 1e9, whole = TRUE)
}

chunk_sizes <- function(samples) {
  full <- samples %/% CHUNK_SIZE
  c(rep(CHUNK_SIZE, full), if (samples %% CHUNK_SIZE) samples %% CHUNK_SIZE)
}

# Menjalankan `code` dengan aliran acak L'Ecuyer ke-`stream`. Aliran yang
# berbeda dijamin tidak tumpang tindih.
with_stream <- function(seed, stream, code) {
  with_seed(seed, kind = "L'Ecuyer-CMRG", {
    current <- get(".Random.seed", globalenv())
    for (k in seq_len(stream - 1)) current <- parallel::nextRNGStream(current)
    assign(".Random.seed", current, globalenv()) # nolint: object_name_linter.
    force(code)
  })
}

# Satu potongan bootstrap: matriks dengan status di kolom pertama. Potongan
# ke-k memakai aliran acak ke-k.
bootstrap_chunk <- function(fit, stream, size, seed) {
  width <- length(unlist(fit$model$index$labels))
  draws <- matrix(NA_real_, size, width + 1)
  with_stream(seed, stream, for (b in seq_len(size)) draws[b, ] <- bootstrap_draw(fit, sample.int(fit$n, replace = TRUE), width))
  draws
}

bootstrap_draw <- function(fit, rows, width) {
  refit <- tryCatch(
    fit_matrix(fit$raw[rows, , drop = FALSE], fit$model, fit$settings, fit),
    simpulsem_user_error = function(e) NULL
  )
  if (is.null(refit) || !refit$converged) return(c(DRAW_FAILED, rep(NA_real_, width)))
  status <- DRAW_OK
  if (fit$settings$consistent) {
    checks <- admissibility_checks(refit)
    if (any(checks[IMPOSSIBLE])) return(c(DRAW_INADMISSIBLE, rep(NA_real_, width)))
    if (any(checks)) status <- DRAW_IMPROPER
  }
  c(status, unlist(parameter_values(refit), use.names = FALSE))
}

bootstrap_summary <- function(fit, draws, level, seed) {
  status <- draws[, 1]
  usable <- draws[status %in% c(DRAW_OK, DRAW_IMPROPER), -1, drop = FALSE]
  if (nrow(usable) < nrow(draws) / 2) {
    stop_user(say(
      "More than half of the bootstrap samples gave no admissible solution.",
      "Lebih dari separuh bootstrap sample tidak menghasilkan solusi yang layak (admissible)."
    ))
  }
  structure(
    list(tables = bootstrap_tables(fit, usable, level), samples = nrow(draws), level = level, seed = seed,
         failed = sum(status == DRAW_FAILED), inadmissible = sum(status == DRAW_INADMISSIBLE),
         improper = sum(status == DRAW_IMPROPER), flips = sign_flips(fit, usable)),
    class = "pls_bootstrap"
  )
}

# Bagian sampel yang arah skor konstruknya berlawanan dengan sampel asli.
sign_flips <- function(fit, draws) {
  model <- fit$model$measured
  labels <- fit$model$index$labels
  position <- which(rep(names(labels), lengths(labels)) == "weights")
  original <- unname(parameter_values(fit)$weights)
  vapply(model$block, function(rows) {
    mean(drop(draws[, position[rows], drop = FALSE] %*% original[rows]) < 0)
  }, 0)
}

bootstrap_tables <- function(fit, draws, level) {
  groups <- parameter_groups(fit)
  group_of <- rep(names(groups), lengths(groups))
  tail <- (1 - level) / 2
  lapply(stats::setNames(nm = names(groups)), function(group) {
    estimate <- unname(groups[[group]])
    part <- draws[, group_of == group, drop = FALSE]
    error <- apply(part, 2, stats::sd)
    limits <- apply(part, 2, stats::quantile, probs = c(tail, 1 - tail), names = FALSE)
    limits <- matrix(limits, nrow = 2)
    # Muatan konstruk satu indikator selalu 1 sehingga tidak punya galat baku.
    t_value <- ifelse(error < 1e-10, NA, estimate / error)
    data.frame(
      parameter = as.character(names(groups[[group]])), estimate = estimate, se = error, t = t_value,
      p = 2 * stats::pt(-abs(t_value), df = nrow(draws) - 1),
      lower = limits[1, ], upper = limits[2, ]
    )
  })
}
