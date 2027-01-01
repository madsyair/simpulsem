# Necessary condition analysis (NCA, F-21): konstruk mana yang harus mencapai
# tingkat tertentu supaya konstruk tujuan dapat mencapai tingkat tertentu.

NCA_LEVELS <- seq(0, 100, by = 10)
# Tanpa bootstrap pun uji permutasi tetap murah, jadi ada batas bawahnya.
NCA_PERMUTATIONS <- 1000
NCA_SLACK <- 1e-9

nca_wanted <- function(settings) !identical(settings$nca %||% "none", "none")

nca_reason <- function(fit) {
  if (is_corrected(fit)) say("NCA needs construct scores, which PLSc does not provide. Choose PLS-SEM.",
                             "NCA memerlukan skor konstruk yang tidak tersedia pada PLSc. Pilih PLS-SEM.")
}

# Pasangan yang dinilai: setiap konstruk yang menuju konstruk tujuan, langsung
# atau lewat mediator. Konstruk dengan weight negatif dilewati karena skornya
# yang tinggi tidak berarti jawaban yang tinggi.
nca_pairs <- function(fit) {
  constructs <- fit$model$constructs
  negative <- constructs[colSums(composite_weights(fit)[, constructs, drop = FALSE] < 0) > 0]
  reach <- fit$model$index$reach
  pairs <- data.frame(target = constructs[reach[, 2]], construct = constructs[reach[, 1]])
  pairs <- pairs[!pairs$target %in% negative & !pairs$construct %in% negative, ]
  pairs <- pairs[order(match(pairs$target, fit$model$order), match(pairs$construct, constructs)), ]
  rownames(pairs) <- NULL
  list(table = pairs, negative = negative)
}

# Susunan x yang tetap sama di setiap permutasi: urutan responden, nilai x yang
# berbeda, dan posisi terakhir setiap nilai itu.
nca_layout <- function(x) {
  order <- order(x)
  sorted <- x[order]
  last <- which(c(diff(sorted) > 0, TRUE))
  list(order = order, x = sorted[last], last = last, low = sorted[1], high = sorted[length(sorted)])
}

# Titik puncak: nilai y tertinggi sejauh ini, setiap kali naik. `count` adalah
# banyaknya responden yang berada tepat di titik itu.
nca_peers <- function(layout, y) {
  y <- y[layout$order]
  ceiling <- cummax(y)[layout$last]
  rises <- c(TRUE, diff(ceiling) > 0)
  first <- c(1L, layout$last[-length(layout$last)] + 1L)
  count <- mapply(function(from, to, top) sum(y[from:to] == top), first[rises], layout$last[rises], ceiling[rises])
  list(x = layout$x[rises], y = ceiling[rises], count = count)
}

# Garis lurus lewat titik puncak (CR-FDH); NULL bila hanya ada satu titik.
nca_line <- function(peers) {
  if (length(peers$x) < 2) return(NULL)
  w <- peers$count / sum(peers$count)
  centre <- c(sum(w * peers$x), sum(w * peers$y))
  slope <- sum(w * (peers$x - centre[1]) * (peers$y - centre[2])) / sum(w * (peers$x - centre[1])^2)
  c(intercept = centre[2] - slope * centre[1], slope = slope)
}

# Luas daerah kosong di atas garis batas, dibagi luas daerah yang mungkin.
nca_effect <- function(layout, y, ceiling) {
  range_y <- range(y)
  area <- (layout$high - layout$low) * (range_y[2] - range_y[1])
  if (area <= 0) return(0)
  if (ceiling == "ce_fdh") {
    steps <- length(layout$last)
    height <- range_y[2] - cummax(y[layout$order])[layout$last[-steps]]
    return(sum(diff(layout$x) * height) / area)
  }
  line <- nca_line(nca_peers(layout, y))
  if (is.null(line)) return(0)
  # Garisnya naik; daerah kosong dipotong pada batas bawah dan batas atas y.
  at <- function(value) min(max((value - line[["intercept"]]) / line[["slope"]], layout$low), layout$high)
  floor <- at(range_y[1])
  top <- at(range_y[2])
  empty <- function(x) range_y[2] - line[["intercept"]] - line[["slope"]] * x
  ((floor - layout$low) * (range_y[2] - range_y[1]) + (top - floor) * (empty(floor) + empty(top)) / 2) / area
}

# Nilai x terkecil yang masih memungkinkan y mencapai `level`. NA berarti tidak
# ada syarat: nilai x terendah pun sudah mencapainya.
nca_required <- function(layout, y, ceiling, level) {
  peers <- nca_peers(layout, y)
  needed <- if (ceiling == "ce_fdh") {
    vapply(level, function(value) peers$x[which(peers$y >= value - NCA_SLACK)[1]], 0)
  } else {
    line <- nca_line(peers)
    if (is.null(line)) rep(layout$low, length(level)) else (level - line[["intercept"]]) / line[["slope"]]
  }
  # Di atas nilai y tertinggi yang pernah ada, tidak ada bukti apa pun.
  needed[level > max(y) + NCA_SLACK] <- Inf
  ifelse(needed <= layout$low + NCA_SLACK, NA_real_, pmin(needed, ifelse(is.finite(needed), layout$high, Inf)))
}

nca_scores <- function(fit) construct_scores(fit)

# Permutasi memutus hubungan x dan y dengan mengacak y.
nca_chunk <- function(fit, settings, stream, size, seed) {
  pairs <- nca_pairs(fit)$table
  scores <- nca_scores(fit)
  layouts <- lapply(stats::setNames(nm = unique(pairs$construct)), function(name) nca_layout(scores[, name]))
  draws <- matrix(0, size, nrow(pairs))
  with_stream(seed, stream, for (b in seq_len(size)) {
    rows <- sample.int(fit$n)
    for (k in seq_len(nrow(pairs))) draws[b, k] <- nca_effect(layouts[[pairs$construct[k]]], scores[rows, pairs$target[k]], settings$nca)
  })
  draws
}

nca_summary <- function(fit, settings, draws, ipma = NULL) {
  found <- nca_pairs(fit)
  pairs <- found$table
  result <- list(ceiling = settings$nca, negative = found$negative, samples = NROW(draws))
  if (!nrow(pairs)) return(result)
  scores <- nca_scores(fit)
  each <- lapply(seq_len(nrow(pairs)), function(k) {
    x <- scores[, pairs$construct[k]]
    y <- scores[, pairs$target[k]]
    layout <- nca_layout(x)
    effect <- nca_effect(layout, y, settings$nca)
    peers <- nca_peers(layout, y)
    line <- if (settings$nca == "cr_fdh") nca_line(peers)
    needed <- nca_required(layout, y, settings$nca, min(y) + NCA_LEVELS / 100 * diff(range(y)))
    list(
      row = data.frame(
        effect = effect, p = permutation_p(draws[, k] >= effect - NCA_SLACK),
        accuracy = if (is.null(line)) 100 else 100 * mean(y <= line[["intercept"]] + line[["slope"]] * x + NCA_SLACK)
      ),
      level = 100 * (needed - min(x)) / diff(range(x)), share = nca_below(x, needed), peers = peers, line = line
    )
  })
  wide <- function(part) {
    values <- do.call(rbind, lapply(each, `[[`, part))
    cbind(pairs, stats::setNames(as.data.frame(values), paste0("l", NCA_LEVELS)))
  }
  result$table <- cbind(pairs, do.call(rbind, lapply(each, `[[`, "row")))
  result$levels <- wide("level")
  result$below <- wide("share")
  result$map <- nca_map(result, scores, settings, ipma)
  result$plots <- nca_plots(pairs, scores, each)
  result
}

# Persentase responden yang belum mencapai tingkat yang diperlukan.
nca_below <- function(x, needed) vapply(needed, function(value) if (is.na(value)) 0 else 100 * mean(x < value - NCA_SLACK), 0)

NCA_EFFECT <- 0.1
NCA_ALPHA <- 0.05
nca_necessary <- function(table) table$effect >= NCA_EFFECT & table$p < NCA_ALPHA

# Combined importance-performance map (cIPMA): IPMA ditambah tingkat yang
# diperlukan supaya konstruk tujuan mencapai sasaran pada skala 0 sampai 100.
nca_map <- function(result, scores, settings, ipma) {
  if (is.null(ipma) || !NROW(ipma$table)) return(NULL)
  key <- function(table) paste(table$target, table$construct, sep = "\r")
  at <- match(key(ipma$table), key(result$table))
  rows <- ipma$table[!is.na(at), ]
  at <- at[!is.na(at)]
  if (!length(at)) return(NULL)
  goal <- settings$nca_target
  needed <- vapply(seq_along(at), function(k) {
    nca_required(nca_layout(ipma$scores[, rows$construct[k]]), ipma$scores[, rows$target[k]], settings$nca, goal)
  }, 0)
  reached <- apply(ipma$scores[, rows$target, drop = FALSE], 2, max) >= goal - NCA_SLACK
  data.frame(
    target = rows$target, construct = rows$construct, importance = rows$importance, performance = rows$performance,
    necessary = nca_necessary(result$table)[at], needed = ifelse(reached, needed, NA),
    below = ifelse(reached, vapply(seq_along(at), function(k) nca_below(ipma$scores[, rows$construct[k]], needed[k]), 0), NA),
    row.names = NULL
  )
}

# Titik untuk grafik, dalam persen dari rentang skor yang teramati.
nca_plots <- function(pairs, scores, each) {
  percent <- function(value, x) 100 * (value - min(x)) / diff(range(x))
  lapply(seq_len(nrow(pairs)), function(k) {
    x <- scores[, pairs$construct[k]]
    y <- scores[, pairs$target[k]]
    points <- unique(round(cbind(percent(x, x), percent(y, y)), 2))
    line <- each[[k]]$line
    ends <- if (!is.null(line)) percent(line[["intercept"]] + line[["slope"]] * range(x), y)
    list(target = pairs$target[k], construct = pairs$construct[k], x = points[, 1], y = points[, 2],
         peer_x = percent(each[[k]]$peers$x, x), peer_y = percent(each[[k]]$peers$y, y), line = ends)
  })
}
