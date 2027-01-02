# Perbandingan dua sampai lima kelompok (F-12, F-27). Dua kelompok dihitung oleh
# groups.R. Untuk tiga kelompok atau lebih ada satu uji menyeluruh per jalur,
# lalu setiap pasangan diuji seperti dua kelompok biasa dengan koreksi Holm.
MAX_COMPARED_GROUPS <- 5

#' Membandingkan kelompok responden
#'
#' Model diestimasi di setiap kelompok. Kesetaraan pengukuran diperiksa dengan
#' MICOM, lalu selisih jalur diuji dengan permutation test dan bootstrap MGA.
#' Untuk tiga sampai lima kelompok, setiap jalur lebih dahulu diuji sekaligus
#' di semua kelompok, lalu setiap pasangan kelompok diuji dengan koreksi Holm.
#'
#' @param data `data.frame` indikator.
#' @param model Hasil [pls_model()].
#' @param group Daftar berisi `values` (kelompok setiap baris data), `name`
#'   (nama kolomnya), dan kelompok yang dibandingkan: `first` dan `second`, atau
#'   `groups` berisi dua sampai lima nilai.
#' @param settings Pengaturan seperti pada [run_analysis()]. `bootstrap` juga
#'   menjadi banyaknya permutasi; 0 berarti tanpa pengujian.
#' @param cores Banyaknya inti prosesor.
#' @return Objek kelas `pls_groups`. Untuk tiga kelompok atau lebih, `omnibus`
#'   berisi uji menyeluruh setiap jalur dan `pairs` hasil setiap pasangan.
#' @references
#' Henseler, J., Ringle, C. M., & Sarstedt, M. (2016). Testing measurement
#' invariance of composites using partial least squares. *International
#' Marketing Review*, 33(3), 405-431.
#'
#' Chin, W. W., & Dibbern, J. (2010). An introduction to a permutation based
#' procedure for multi-group PLS analysis. In *Handbook of Partial Least
#' Squares*. Springer.
#'
#' Holm, S. (1979). A simple sequentially rejective multiple test procedure.
#' *Scandinavian Journal of Statistics*, 6(2), 65-70.
#' @examples
#' contoh <- example_survey(200)
#' kelompok <- list(name = "Kelas", values = rep(c("A", "B"), 100), first = "A", second = "B")
#' compare_groups(contoh$data, contoh$model, kelompok, list(bootstrap = 100))$paths
#' @export
compare_groups <- function(data, model, group, settings = list(), cores = 1) {
  settings <- complete_settings(settings)
  set <- group_set(data, model, settings, group)
  jobs <- group_set_jobs(set, settings$bootstrap)
  draws <- run_parallel(seq_len(nrow(jobs)), function(k) group_set_job(jobs[k, ], set, settings$seed), cores)
  summarise_group_set(set, jobs, draws, settings)
}

# Dua kelompok menghasilkan group_pair() biasa; selebihnya sebuah himpunan
# berisi gabungan semua kelompok dan satu group_pair() per pasangan.
group_set <- function(data, model, settings, group) {
  labels <- group_labels(group$groups %||% c(group$first, group$second))
  two <- function(names) group_pair(data, model, settings, list(name = group$name, values = group$values, first = names[1], second = names[2]))
  if (length(labels) <= 2) return(two(labels))
  if (length(labels) > MAX_COMPARED_GROUPS) {
    stop_user(say("Compare at most %d groups at once.", "Bandingkan paling banyak %d kelompok sekaligus.", MAX_COMPARED_GROUPS))
  }
  if (anyDuplicated(labels)) stop_user(say("Choose different groups.", "Pilih kelompok yang berbeda-beda."))
  index <- utils::combn(length(labels), 2)
  pairs <- lapply(seq_len(ncol(index)), function(k) two(labels[index[, k]]))
  # Setiap kelompok muncul di pasangan pertama yang memuatnya.
  holder <- lapply(seq_along(labels), function(g) {
    k <- which(colSums(index == g) > 0)[1]
    list(pair = k, side = which(index[, k] == g))
  })
  size <- vapply(holder, function(h) pairs[[h$pair]]$size[h$side], 0)
  rows <- unlist(lapply(labels, function(label) which(group_labels(group$values) == label)))
  settings$copula <- NULL
  model$globals <- NULL
  pooled <- estimate_model(data[rows, , drop = FALSE], model, settings)
  fits <- lapply(holder, function(h) pairs[[h$pair]]$fits[[h$side]])
  list(name = as_text(group$name), labels = labels, fits = fits, pooled = pooled, size = size, others = nrow(data) - length(rows),
       usable = all(vapply(fits, is_usable, NA)), pooled_usable = is_usable(pooled), pairs = pairs, index = index)
}

# Setiap pasangan memakai aliran permutasi yang sama dengan perbandingan dua
# kelompok, sehingga p value-nya sama. Bootstrap cukup sekali per kelompok.
MANY_STREAMS <- 10
group_set_jobs <- function(set, samples) {
  if (is.null(set$pairs)) return(group_jobs(set, samples))
  if (!samples || !set$usable) return(job_table(character(0), 0))
  tested <- which(vapply(set$pairs, function(pair) pair$pooled_usable, NA))
  kinds <- c(paste0("group", seq_along(set$labels)), if (length(tested)) paste0("pair", tested), if (set$pooled_usable) "omnibus")
  do.call(rbind, lapply(kinds, job_table, samples))
}

group_set_job <- function(job, set, seed) {
  if (is.null(set$pairs)) return(run_job(job, NULL, set, seed))
  kind <- sub("[0-9]+$", "", job$kind)
  which <- suppressWarnings(as.integer(sub("^[a-z]+", "", job$kind)))
  stream <- function(position) job$chunk + STREAM_GAP * position
  switch(kind,
    group = bootstrap_chunk(set$fits[[which]], stream(if (which <= 2) which else MANY_STREAMS + which), job$size, seed),
    pair = permutation_chunk(set$pairs[[which]], stream(match("permutation", JOB_KINDS) - 1), job$size, seed),
    omnibus = omnibus_chunk(set, stream(MANY_STREAMS), job$size, seed)
  )
}

# Jarak setiap jalur antarkelompok: akar rata-rata kuadrat selisihnya dari
# rata-rata tertimbang ukuran kelompok. Nol bila semua kelompok sama, dan untuk
# dua kelompok sebanding dengan nilai mutlak selisihnya.
group_spread <- function(values, size) {
  share <- size / sum(size)
  centre <- colSums(values * share)
  sqrt(colSums((values - rep(centre, each = nrow(values)))^2 * share))
}

spread_of_fits <- function(fits, size) group_spread(do.call(rbind, lapply(fits, compared_parameters)), size)

omnibus_chunk <- function(set, stream, size, seed) {
  member <- rep(seq_along(set$size), set$size)
  width <- length(compared_parameters(set$pooled))
  draws <- matrix(NA_real_, size, width + 1)
  with_stream(seed, stream, for (b in seq_len(size)) {
    shuffled <- member[sample.int(length(member))]
    again <- refit_parts(set$pooled, lapply(seq_along(set$size), function(g) shuffled == g))
    draws[b, ] <- c(again$status, if (again$status == DRAW_OK) spread_of_fits(again$fits, set$size) else rep(NA_real_, width))
  })
  draws
}

summarise_group_set <- function(set, jobs, draws, settings) {
  if (is.null(set$pairs)) return(summarise_groups(set, jobs, draws, settings))
  of_kind <- function(kind, name) {
    chosen <- jobs$kind == kind
    list(jobs = transform(jobs[chosen, ], kind = rep(name, sum(chosen))), draws = draws[chosen])
  }
  pairs <- lapply(seq_along(set$pairs), function(k) {
    found <- of_kind(paste0("pair", k), "permutation")
    parts <- if (nrow(found$jobs)) list(of_kind(paste0("group", set$index[1, k]), "first"), of_kind(paste0("group", set$index[2, k]), "second"), found) else list(found)
    summarise_groups(set$pairs[[k]], do.call(rbind, lapply(parts, `[[`, "jobs")), do.call(c, lapply(parts, `[[`, "draws")), settings)
  })
  # Satu keluarga uji per jalur: semua pasangan kelompok pada jalur itu.
  raw <- vapply(pairs, function(pair) pair$paths$p, pairs[[1]]$paths$p)
  holm <- matrix(apply(matrix(raw, ncol = length(pairs)), 1, stats::p.adjust, method = "holm"), nrow = length(pairs))
  for (k in seq_along(pairs)) pairs[[k]]$paths$p_holm <- holm[k, ]
  omnibus <- omnibus_table(set, do.call(rbind, draws[jobs$kind == "omnibus"]), settings$level)
  bootstraps <- lapply(seq_along(set$fits), function(g) {
    found <- of_kind(paste0("group", g), "group")$draws
    if (length(found)) try_user(bootstrap_summary(set$fits[[g]], do.call(rbind, found), settings$level, settings$seed))
  })
  structure(c(set[c("name", "labels", "fits", "size", "others", "usable", "pooled_usable")], list(
    level = settings$level, samples = settings$bootstrap, tested = any(vapply(pairs, function(pair) pair$tested, NA)),
    dropped = omnibus$dropped, bootstraps = bootstraps, omnibus = omnibus$table, pairs = pairs
  )), class = "pls_groups")
}

omnibus_table <- function(set, draws, level) {
  values <- do.call(rbind, lapply(set$fits, compared_parameters))
  labels <- set$pooled$model$index$labels
  observed <- group_spread(values, set$size)
  usable <- if (!is.null(draws)) draws[draws[, 1] == DRAW_OK, -1, drop = FALSE]
  enough <- NROW(usable) > 0 && nrow(usable) >= nrow(draws) / 2 && 1 / (nrow(usable) + 1) <= risk(level)
  lowest <- apply(values, 2, which.min)
  highest <- apply(values, 2, which.max)
  at <- function(row) values[cbind(row, seq_along(observed))]
  list(dropped = if (is.null(draws)) 0 else nrow(draws) - NROW(usable), table = data.frame(
    parameter = c(labels$paths, labels$specific), kind = rep(c("paths", "specific"), c(length(labels$paths), length(labels$specific))),
    low_group = set$labels[lowest], low = at(lowest), high_group = set$labels[highest], high = at(highest),
    p = if (enough) vapply(seq_along(observed), function(j) permutation_p(usable[, j] >= observed[j] - ITERATION_TIE), 0) else NA_real_
  ))
}
