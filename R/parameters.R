# Daftar parameter sebuah model: posisi dan namanya. Estimasi, bootstrap, dan
# tabel memakai urutan yang sama.

# Posisi setiap parameter. Dihitung sekali per model karena dipakai ribuan kali
# oleh bootstrap.
parameter_index <- function(model) {
  names <- model$constructs
  nodes <- model$nodes
  size <- length(names)
  label <- function(cells) path_label(nodes[cells[, 1]], nodes[cells[, 2]])
  edges <- which(model$structure > 0, arr.ind = TRUE, useNames = FALSE)
  walks <- solve(diag(size) - model$inner) - diag(size)
  reach <- which(walks > 0.5, arr.ind = TRUE, useNames = FALSE)
  pairs <- reflective_pairs(model)
  parts <- model$measured$parts
  lower_pairs <- reflective_pairs(model$lower, parts)
  moderated <- model$moderated
  list(
    edges = edges, reach = reach, pairs = pairs, lower_pairs = lower_pairs, moderated = moderated,
    cells = loading_cells(model, names), lower_cells = loading_cells(model$lower, parts),
    routes = lapply(model$routes, function(route) {
      position <- match(route, names)
      cbind(position[-length(position)], position[-1])
    }),
    labels = list(
      paths = label(edges), specific = vapply(model$routes, paste, "", collapse = ARROW),
      total = label(reach), loadings = model$measured$item, weights = model$measured$item,
      htmt = c(pair_label(model, pairs), pair_label(model$lower, lower_pairs)), slopes = slope_labels(model$interactions),
      differences = slope_difference_labels(model$interactions),
      moderated = vapply(Filter(function(m) m$linear, moderated), moderated_label, ""),
      conditional = unlist(lapply(moderated, function(m) paste0(route_label(m$route), " (", m$moderator, " ", level_names(), ")")))
    )
  )
}

# Pasangan konstruk reflektif; bila `parts` diisi, hanya yang memuat komponen.
reflective_pairs <- function(model, parts = model$constructs) {
  if (is.null(model)) return(matrix(0L, 0, 2))
  pairs <- which(lower.tri(model$inner), arr.ind = TRUE, useNames = FALSE)
  reflective <- model$mode == "reflective"
  wanted <- model$constructs %in% parts
  pairs[reflective[pairs[, 1]] & reflective[pairs[, 2]] & (wanted[pairs[, 1]] | wanted[pairs[, 2]]), , drop = FALSE]
}

pair_label <- function(model, pairs) paste(model$constructs[pairs[, 2]], "<->", model$constructs[pairs[, 1]], recycle0 = TRUE)

loading_cells <- function(model, constructs) {
  if (is.null(model)) return(matrix(0L, 0, 2))
  position <- match(constructs, model$constructs)
  cbind(unlist(model$block[position], use.names = FALSE), rep(position, lengths(model$block[position])))
}

SLOPE_LEVELS <- c(-1, 0, 1)

# Keempat titik interaksi tiga arah: tingkat W lalu Z. Pasangan selisihnya
# disusun menurut pertanyaannya: pengaruh W pada Z tinggi dan rendah, pengaruh Z
# pada W tinggi dan rendah, lalu kedua pasangan yang berlawanan.
THREE_WAY_LEVELS <- cbind(c(1, 1, -1, -1), c(1, -1, 1, -1))
SLOPE_PAIRS <- cbind(c(1, 3), c(2, 4), c(1, 2), c(3, 4), c(1, 4), c(2, 3))

level_names <- function() c("\u22121 SD", "mean", "+1 SD")

route_label <- function(route) paste(route, collapse = ARROW)

moderated_label <- function(m) paste0(route_label(m$route), " (", m$moderator, ")")

slope_labels <- function(interactions) {
  if (is.null(interactions)) return(character(0))
  unlist(lapply(seq_len(nrow(interactions)), function(k) {
    if (is_three_way(interactions[k, ])) return(three_way_labels(interactions[k, ]))
    paste0(path_label(interactions$predictor[k], interactions$target[k]), " (", interactions$moderator[k], " ", level_names(), ")")
  }))
}

# Interaksi tiga arah punya moderator kedua di kolom `second`.
is_three_way <- function(interactions) !is.na(interactions$second)

# Nama keempat slope, misalnya "X -> Y (W +1 SD, Z -1 SD)".
three_way_levels <- function(row) {
  text <- function(level) level_names()[level + 2]
  paste0(row$moderator, " ", text(THREE_WAY_LEVELS[, 1]), ", ", row$second, " ", text(THREE_WAY_LEVELS[, 2]))
}

three_way_labels <- function(row) paste0(path_label(row$predictor, row$target), " (", three_way_levels(row), ")")

slope_difference_labels <- function(interactions) {
  as.character(unlist(lapply(which(is_three_way(interactions %||% list(second = NULL))), function(k) {
    row <- interactions[k, ]
    levels <- three_way_levels(row)
    paste0(path_label(row$predictor, row$target), " (", levels[SLOPE_PAIRS[1, ]], " vs ", levels[SLOPE_PAIRS[2, ]], ")")
  })))
}
