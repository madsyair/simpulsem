# Redundancy analysis (F-23): validitas konvergen konstruk formatif, yaitu
# seberapa kuat indikatornya bersama-sama menjelaskan satu pertanyaan global.

# Konstruk, indikator baku, dan jawaban pertanyaan globalnya.
redundancy_blocks <- function(fit) {
  globals <- fit$model$globals
  blocks <- lapply(names(globals), function(name) {
    part <- if (name %in% fit$model$constructs) fit else fit$lower
    rows <- part$model$block[[name]]
    z <- part$z[, rows, drop = FALSE]
    answer <- fit$globals[, globals[[name]]]
    known <- !is.na(answer)
    list(x = z[known, , drop = FALSE], y = answer[known], direction = stats::cor(drop(z[known, , drop = FALSE] %*% part$weights[rows, name]), answer[known]))
  })
  stats::setNames(blocks, names(globals))
}

# Korelasi berganda: sama dengan jalur dari konstruk formatif (mode B) ke satu
# indikator dalam model dua konstruk.
multiple_correlation <- function(x, y) {
  r <- stats::cor(cbind(x, y))
  k <- ncol(x)
  between <- r[seq_len(k), k + 1]
  solved <- tryCatch(solve(r[seq_len(k), seq_len(k)], between), error = function(e) NULL)
  if (is.null(solved) || anyNA(solved)) NA_real_ else sqrt(min(1, max(0, sum(between * solved))))
}

redundancy_chunk <- function(fit, stream, size, seed) {
  blocks <- redundancy_blocks(fit)
  draws <- matrix(NA_real_, size, length(blocks))
  # Setiap konstruk memulai aliran acaknya sendiri, jadi urutan konstruk tidak mengubah intervalnya.
  for (k in seq_along(blocks)) {
    with_stream(seed, stream, for (b in seq_len(size)) {
      rows <- sample.int(length(blocks[[k]]$y), replace = TRUE)
      draws[b, k] <- suppressWarnings(multiple_correlation(blocks[[k]]$x[rows, , drop = FALSE], blocks[[k]]$y[rows]))
    })
  }
  draws
}

redundancy_summary <- function(fit, settings, draws = NULL) {
  blocks <- redundancy_blocks(fit)
  value <- vapply(blocks, function(block) multiple_correlation(block$x, block$y), 0, USE.NAMES = FALSE)
  size <- vapply(blocks, function(block) length(block$y), 0L, USE.NAMES = FALSE)
  items <- vapply(blocks, function(block) ncol(block$x), 0L, USE.NAMES = FALSE)
  tail <- (1 - settings$level) / 2
  limits <- matrix(NA_real_, 2, length(value))
  if (!is.null(draws)) limits[] <- apply(draws, 2, stats::quantile, probs = c(tail, 1 - tail), names = FALSE, na.rm = TRUE)
  data.frame(
    construct = names(blocks), global = unname(unlist(fit$model$globals)), estimate = value, lower = limits[1, ], upper = limits[2, ],
    r2 = value^2, adjusted = 1 - (1 - value^2) * (size - 1) / (size - items - 1), n = size,
    reversed = vapply(blocks, function(block) block$direction < 0, NA, USE.NAMES = FALSE)
  )
}
