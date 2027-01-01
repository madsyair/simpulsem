# Perbandingan dua kelompok (F-11 sampai F-13): kesetaraan pengukuran (MICOM),
# permutation test untuk selisih jalur, dan bootstrap MGA.
#
# Perhitungannya dibagi menjadi pekerjaan (`jobs`) yang tidak saling
# bergantung, sehingga dapat disebar ke beberapa inti atau pekerja browser.

# Aliran acak setiap jenis pekerjaan dipisah sejauh ini supaya bootstrap kedua
# kelompok tidak memakai deretan angka acak yang sama. Banyaknya potongan per
# jenis paling besar 100 (10000 sampel).
STREAM_GAP <- 100
JOB_KINDS <- c("bootstrap", "first", "second", "permutation")

#' Membandingkan dua kelompok responden
#'
#' Model diestimasi di setiap kelompok. Kesetaraan pengukuran diperiksa dengan
#' MICOM, lalu selisih jalur diuji dengan permutation test dan bootstrap MGA.
#'
#' @param data `data.frame` indikator.
#' @param model Hasil [pls_model()].
#' @param group Daftar berisi `values` (kelompok setiap baris data), `first`
#'   dan `second` (dua nilai yang dibandingkan), serta `name` (nama kolomnya).
#' @param settings Pengaturan seperti pada [run_analysis()]. `bootstrap` juga
#'   menjadi banyaknya permutasi; 0 berarti tanpa pengujian.
#' @param cores Banyaknya inti prosesor.
#' @return Objek kelas `pls_groups`.
#' @references
#' Henseler, J., Ringle, C. M., & Sarstedt, M. (2016). Testing measurement
#' invariance of composites using partial least squares. *International
#' Marketing Review*, 33(3), 405-431.
#'
#' Chin, W. W., & Dibbern, J. (2010). An introduction to a permutation based
#' procedure for multi-group PLS analysis. In *Handbook of Partial Least
#' Squares*. Springer.
#' @examples
#' contoh <- example_survey(200)
#' kelompok <- list(name = "Kelas", values = rep(c("A", "B"), 100), first = "A", second = "B")
#' compare_groups(contoh$data, contoh$model, kelompok, list(bootstrap = 100))$paths
#' @export
compare_groups <- function(data, model, group, settings = list(), cores = 1) {
  settings <- complete_settings(settings)
  pair <- group_pair(data, model, settings, group)
  jobs <- group_jobs(pair, settings$bootstrap)
  draws <- run_parallel(seq_len(nrow(jobs)), function(k) run_job(jobs[k, ], NULL, pair, settings$seed), cores)
  summarise_groups(pair, jobs, draws, settings)
}

# Estimasi per kelompok dan gabungannya. Baris kelompok pertama selalu di atas.
group_pair <- function(data, model, settings, group) {
  # Pemeriksaan tambahan hanya untuk analisis utama.
  settings$copula <- NULL
  model$globals <- NULL
  labels <- group_labels(c(group$first, group$second))
  values <- group_labels(group$values)
  if (length(values) != nrow(data)) stop_user(say("The group column must have one value per respondent.", "Kolom kelompok harus punya satu nilai per responden."))
  if (length(labels) != 2 || anyNA(labels) || !all(nzchar(labels)) || labels[1] == labels[2]) {
    stop_user(say("Choose two different groups.", "Pilih dua kelompok yang berbeda."))
  }
  rows <- lapply(labels, function(label) which(values == label))
  empty <- lengths(rows) == 0
  if (any(empty)) stop_user(say("No respondents in group: ", "Tidak ada responden di kelompok: "), quote_list(labels[empty]))
  estimate <- function(part) estimate_model(data[part, , drop = FALSE], model, settings)
  fits <- Map(function(part, label) {
    tryCatch(estimate(part), simpulsem_user_error = function(e) {
      stop_user(say("Group \"%s\": ", "Kelompok \"%s\": ", label), conditionMessage(e))
    })
  }, rows, labels)
  pooled <- estimate(unlist(rows))
  size <- vapply(fits, function(fit) fit$n, 0)
  list(name = as_text(group$name), labels = labels, fits = unname(fits), pooled = pooled, size = unname(size),
       others = nrow(data) - sum(lengths(rows)), usable = all(vapply(fits, is_usable, NA)), pooled_usable = is_usable(pooled),
       scores = pooled_scores(pooled))
}

# Nama kelompok sebagai teks. Angka ditulis lengkap (100000, bukan 1e+05),
# sama seperti di antarmuka.
group_labels <- function(x) {
  text <- if (is.numeric(x)) vapply(x, format, "", scientific = FALSE, digits = 15, trim = TRUE) else trimws(as.character(x))
  ifelse(is.na(x), NA, text)
}

# Bobot setiap komposit pada indikator mentah. Untuk higher-order construct,
# bobot komponennya diteruskan ke indikator komponen itu.
composite_weights <- function(fit) {
  if (is.null(fit$lower)) return(fit$weights)
  lower <- fit$lower$weights
  parts <- fit$model$measured$parts
  items <- rownames(lower)
  weights <- matrix(0, length(items), ncol(fit$weights), dimnames = list(items, colnames(fit$weights)))
  shared <- intersect(rownames(fit$weights), items)
  weights[shared, ] <- fit$weights[shared, ]
  weights <- weights + lower[, parts, drop = FALSE] %*% fit$weights[parts, , drop = FALSE]
  cbind(weights, lower[, parts, drop = FALSE])
}

pooled_z <- function(pooled) standardise(impute_mean(pooled$raw))$z

pooled_scores <- function(pooled) {
  weights <- composite_weights(pooled)
  scores <- pooled_z(pooled)[, rownames(weights), drop = FALSE] %*% weights
  scale_columns(scores, 1 / apply(scores, 2, stats::sd))
}

# Korelasi pooled antara skor berbobot kelompok pertama dan kedua (langkah 2).
compositional_correlation <- function(first, second, r) {
  a <- composite_weights(first)
  b <- composite_weights(second)[rownames(a), , drop = FALSE]
  r <- r[rownames(a), rownames(a)]
  colSums(a * (r %*% b)) / sqrt(colSums(a * (r %*% a)) * colSums(b * (r %*% b)))
}

# Selisih rerata dan log rasio varians skor pooled (langkah 3).
score_differences <- function(scores, member) {
  a <- scores[member, , drop = FALSE]
  b <- scores[!member, , drop = FALSE]
  c(colMeans(a) - colMeans(b), log(apply(a, 2, stats::var) / apply(b, 2, stats::var)))
}

compared_parameters <- function(fit) unlist(parameter_values(fit)[c("paths", "specific")], use.names = FALSE)

# Semua statistik untuk satu pembagian kelompok; `member` menandai kelompok pertama.
group_statistics <- function(pair, first, second, member, r) {
  unname(c(compositional_correlation(first, second, r), score_differences(pair$scores, member),
           compared_parameters(first) - compared_parameters(second)))
}

# Pekerjaan yang diperlukan: potongan bootstrap per kelompok dan permutasi.
group_jobs <- function(pair, samples) {
  if (!samples || !pair$usable || !pair$pooled_usable) return(job_table(character(0), 0))
  do.call(rbind, lapply(JOB_KINDS[-1], job_table, samples))
}

job_table <- function(kind, samples) {
  sizes <- if (length(kind) && samples > 0) chunk_sizes(samples) else numeric(0)
  data.frame(kind = rep(as.character(kind), length(sizes)), chunk = seq_along(sizes), size = sizes)
}

run_job <- function(job, fit, pair, seed) {
  stream <- job$chunk + STREAM_GAP * (match(job$kind, JOB_KINDS) - 1)
  switch(job$kind,
    bootstrap = bootstrap_chunk(fit, stream, job$size, seed),
    first = bootstrap_chunk(pair$fits[[1]], stream, job$size, seed),
    second = bootstrap_chunk(pair$fits[[2]], stream, job$size, seed),
    permutation = permutation_chunk(pair, stream, job$size, seed)
  )
}

permutation_chunk <- function(pair, stream, size, seed) {
  r <- stats::cor(pooled_z(pair$pooled))
  total <- nrow(pair$scores)
  width <- 3 * ncol(pair$scores) + length(compared_parameters(pair$pooled))
  draws <- matrix(NA_real_, size, width + 1)
  with_stream(seed, stream, for (b in seq_len(size)) {
    member <- seq_len(total) %in% sample.int(total, pair$size[1])
    draws[b, ] <- permutation_draw(pair, member, r, width)
  })
  draws
}

permutation_draw <- function(pair, member, r, width) {
  again <- function(rows, start) {
    tryCatch(refit(start, pair$pooled$raw[rows, , drop = FALSE]), simpulsem_user_error = function(e) NULL)
  }
  fits <- list(again(member, pair$pooled), again(!member, pair$pooled))
  failed <- any(vapply(fits, function(fit) is.null(fit) || !fit$converged, NA))
  if (failed) return(c(DRAW_FAILED, rep(NA_real_, width)))
  impossible <- is_corrected(pair$pooled) &&
    any(vapply(fits, function(fit) any(admissibility_checks(fit)[IMPOSSIBLE]), NA))
  if (impossible) return(c(DRAW_INADMISSIBLE, rep(NA_real_, width)))
  c(DRAW_OK, group_statistics(pair, fits[[1]], fits[[2]], member, r))
}

summarise_groups <- function(pair, jobs, draws, settings) {
  of_kind <- function(kind) do.call(rbind, draws[jobs$kind == kind])
  level <- settings$level
  tested <- nrow(jobs) > 0
  bootstraps <- if (tested) Map(function(fit, kind) try_user(bootstrap_summary(fit, of_kind(kind), level, settings$seed)), pair$fits, c("first", "second"))
  permuted <- if (tested) of_kind("permutation")
  usable <- if (tested) permuted[permuted[, 1] == DRAW_OK, -1, drop = FALSE]
  if (tested && nrow(usable) < nrow(permuted) / 2) usable <- NULL
  # p value dua ekor terkecil adalah 2/(P + 1); di bawah itu uji tidak pernah menolak.
  dropped <- if (tested) nrow(permuted) - NROW(usable) else 0
  too_few <- !is.null(usable) && 2 / (nrow(usable) + 1) > risk(level)
  if (too_few) usable <- NULL
  member <- seq_len(nrow(pair$scores)) <= pair$size[1]
  observed <- group_statistics(pair, pair$fits[[1]], pair$fits[[2]], member, stats::cor(pooled_z(pair$pooled)))
  k <- ncol(pair$scores)
  part <- function(positions) list(observed = observed[positions], draws = usable[, positions, drop = FALSE])
  overlap <- if (tested && !any(vapply(bootstraps, is.null, NA))) bootstrap_probability(of_kind("first"), of_kind("second"), pair$fits[[1]])
  structure(c(
    pair[c("name", "labels", "fits", "size", "others", "usable", "pooled_usable")],
    list(
      level = level, samples = settings$bootstrap, dropped = dropped,
      tested = !is.null(usable), too_few = too_few, bootstraps = unname(bootstraps),
      micom = micom_table(pair, part(seq_len(k)), part(k + seq_len(k)), part(2 * k + seq_len(k)), level),
      paths = difference_table(pair, part(seq_along(observed)[-seq_len(3 * k)]), overlap, level)
    )
  ), class = "pls_groups")
}

# p value permutasi menghitung sampel aslinya juga, sehingga tidak pernah nol
# (Phipson & Smyth, 2010). Toleransi menyamakan nilai yang berbeda karena pembulatan.
permutation_p <- function(extreme) (1 + sum(extreme)) / (1 + length(extreme))
TIE <- 1e-10

# Taraf uji; pembulatan mencegah 1 - 0,9 menjadi sedikit di bawah 0,1.
risk <- function(level) round(1 - level, 10)

symmetric_p <- function(draws, observed) permutation_p(abs(draws) >= abs(observed) - ITERATION_TIE)

# Dua kali ekor terkecil. Sebaran rasio varians miring bila ukuran kelompok
# timpang, jadi kedua ekornya dinilai terpisah.
tail_p <- function(draws, observed) {
  min(1, 2 * permutation_p(draws <= observed + ITERATION_TIE), 2 * permutation_p(draws >= observed - ITERATION_TIE))
}

# Iterasi berhenti pada perubahan weight 1e-7, jadi susunan kelompok yang sama
# dapat memberi selisih yang berbeda sebesar itu.
ITERATION_TIE <- 1e-6

two_sided <- function(part, level, p_value) {
  if (is.null(part$draws)) return(data.frame(value = part$observed, lower = NA_real_, upper = NA_real_, p = NA_real_))
  tail <- (1 - level) / 2
  limits <- matrix(apply(part$draws, 2, stats::quantile, probs = c(tail, 1 - tail), names = FALSE), nrow = 2)
  data.frame(value = part$observed, lower = limits[1, ], upper = limits[2, ], p = vapply(seq_along(part$observed), function(j) {
    p_value(part$draws[, j], part$observed[j])
  }, 0))
}

micom_table <- function(pair, composition, mean, variance, level) {
  names <- colnames(pair$scores)
  # Konstruk satu indikator memakai bobot yang sama di semua kelompok.
  trivial <- colSums(composite_weights(pair$pooled) != 0) == 1
  tested <- !is.null(composition$draws)
  limit <- p <- rep(NA_real_, length(names))
  # c di bawah nol berarti arah skor kedua kelompok berlawanan. Bila itu juga
  # sering terjadi pada permutasi, uji c kehilangan maknanya, jadi dinilai sendiri.
  reversed <- composition$observed < 0
  if (tested) {
    reversed <- reversed | colMeans(composition$draws < 0) > min(FLIP_SHARE, risk(level))
    limit <- apply(composition$draws, 2, stats::quantile, probs = 1 - level, names = FALSE)
    p <- vapply(seq_along(names), function(j) permutation_p(composition$draws[, j] <= composition$observed[j] + TIE), 0)
    limit[trivial] <- p[trivial] <- NA
  }
  mean <- two_sided(mean, level, tail_p)
  variance <- two_sided(variance, level, tail_p)
  alpha <- risk(level)
  data.frame(
    construct = names, c = composition$observed, c_limit = limit, c_p = p,
    mean = mean$value, mean_p = mean$p, variance = variance$value, variance_p = variance$p,
    reversed = unname(reversed), composed = if (tested) !reversed & (trivial | p > alpha) else NA, equal = if (tested) mean$p > alpha & variance$p > alpha else NA
  )
}

difference_table <- function(pair, part, overlap, level) {
  labels <- pair$pooled$model$index$labels
  difference <- two_sided(part, level, symmetric_p)
  data.frame(
    parameter = c(labels$paths, labels$specific), kind = rep(c("paths", "specific"), c(length(labels$paths), length(labels$specific))),
    first = compared_parameters(pair$fits[[1]]), second = compared_parameters(pair$fits[[2]]),
    difference = difference$value, lower = difference$lower, upper = difference$upper, p = difference$p,
    p_mga = overlap %||% NA_real_
  )
}

# Bootstrap MGA (Henseler dkk., 2009): peluang parameter kelompok pertama lebih
# besar, dari semua pasangan sampel bootstrap yang dipusatkan; dua sisi.
bootstrap_probability <- function(first, second, fit) {
  labels <- fit$model$index$labels
  columns <- 1 + which(rep(names(labels), lengths(labels)) %in% c("paths", "specific"))
  clean <- function(draws) draws[draws[, 1] %in% c(DRAW_OK, DRAW_IMPROPER), columns, drop = FALSE]
  a <- clean(first)
  b <- clean(second)
  if (!nrow(a) || !nrow(b)) return(NULL)
  vapply(seq_along(columns), function(j) {
    u <- sort(2 * mean(a[, j]) - a[, j])
    v <- 2 * mean(b[, j]) - b[, j]
    # Pasangan seri dihitung setengah, supaya hasilnya sama bila kelompok ditukar.
    greater <- 1 - mean(findInterval(v, u) + findInterval(v, u, left.open = TRUE)) / (2 * length(u))
    2 * min(greater, 1 - greater)
  }, 0)
}
