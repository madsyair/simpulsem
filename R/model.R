#' Menyusun spesifikasi model
#'
#' Memeriksa daftar konstruk dan jalur, lalu mengubahnya menjadi matriks yang
#' dipakai semua algoritma. Kesalahan model dilaporkan dengan nama konstruk
#' atau indikator yang bermasalah.
#'
#' @param constructs Daftar konstruk. Setiap unsur adalah `list` berisi `name`,
#'   `mode` (`"reflective"` atau `"formative"`), dan `indicators`.
#' @param paths Daftar pasangan `c(dari, ke)`.
#' @return Objek kelas `pls_model`.
#' @examples
#' pls_model(
#'   constructs = list(
#'     list(name = "Image", mode = "reflective", indicators = c("c1", "c2")),
#'     list(name = "Loyal", mode = "reflective", indicators = c("l1", "l2"))
#'   ),
#'   paths = list(c("Image", "Loyal"))
#' )
#' @export
pls_model <- function(constructs, paths) {
  if (length(constructs) < 2) stop_user(say("The model needs at least two constructs.", "Model memerlukan paling sedikit dua konstruk."))
  names <- vapply(constructs, function(k) as_text(k$name), "")
  check_construct_names(names)
  modes <- vapply(constructs, function(k) as_text(k$mode), "")
  bad_mode <- !modes %in% c("reflective", "formative")
  if (any(bad_mode)) {
    stop_user(say("Unknown measurement type for: ", "Jenis pengukuran tidak dikenal pada konstruk: "), quote_list(names[bad_mode]))
  }
  indicators <- lapply(constructs, function(k) as.character(unlist(k$indicators)))
  check_indicators(names, indicators)

  inner <- path_matrix(names, paths)
  item <- unlist(indicators)
  block <- rep(seq_along(names), lengths(indicators))
  outer <- matrix(0, length(item), length(names), dimnames = list(item, names))
  outer[cbind(seq_along(item), block)] <- 1

  if (count_routes(inner) > MAX_ROUTES) {
    stop_user(say(
      "The model has more than %d indirect paths. Remove paths that theory does not support.",
      "Model punya lebih dari %d jalur tidak langsung. Kurangi jalur yang tidak didukung teori.", MAX_ROUTES
    ))
  }
  model <- structure(
    list(
      constructs = names,
      mode = stats::setNames(modes, names),
      indicators = stats::setNames(indicators, names),
      item = item,
      block = split(seq_along(item), factor(block, seq_along(names), names)),
      outer = outer,
      inner = inner,
      order = causal_order(inner),
      endogenous = names[colSums(inner) > 0],
      exogenous = names[colSums(inner) == 0],
      routes = indirect_routes(inner)
    ),
    class = "pls_model"
  )
  model$index <- parameter_index(model)
  model
}

# Batas ini jauh di atas model penelitian biasa; model padat dengan 16 konstruk
# punya puluhan ribu rute dan akan membekukan komputer.
MAX_ROUTES <- 500

# Banyaknya jalan berarah dengan dua panah atau lebih, tanpa menelusurinya.
count_routes <- function(inner) {
  order <- causal_order(inner)
  walks <- solve(diag(nrow(inner)) - inner[order, order])
  sum(walks) - nrow(inner) - sum(inner)
}

check_construct_names <- function(names) {
  if (any(!nzchar(names))) stop_user(say("Every construct needs a name.", "Setiap konstruk harus punya nama."))
  if (anyDuplicated(names)) {
    stop_user(say("Construct names must be unique: ", "Nama konstruk harus unik: "), quote_list(unique(names[duplicated(names)])))
  }
}

check_indicators <- function(names, indicators) {
  empty <- names[lengths(indicators) == 0]
  if (length(empty)) stop_user(say("Constructs without indicators: ", "Konstruk belum punya indikator: "), quote_list(empty))
  all_items <- unlist(indicators)
  if (anyDuplicated(all_items)) {
    stop_user(
      say("An indicator can belong to only one construct: ", "Satu indikator hanya boleh dipakai oleh satu konstruk: "),
      quote_list(unique(all_items[duplicated(all_items)]))
    )
  }
}

# Matriks jalur: baris = asal, kolom = tujuan.
path_matrix <- function(names, paths) {
  inner <- matrix(0, length(names), length(names), dimnames = list(names, names))
  for (path in paths) {
    path <- trimws(as.character(unlist(path)))
    if (length(path) != 2 || !all(path %in% names)) {
      stop_user(say("A path refers to a construct that does not exist: ", "Jalur merujuk ke konstruk yang tidak ada: "), quote_list(path))
    }
    if (path[1] == path[2]) {
      stop_user(say("A construct cannot point to itself: ", "Konstruk tidak boleh menunjuk dirinya sendiri: "), path[1])
    }
    inner[path[1], path[2]] <- 1
  }
  isolated <- names[rowSums(inner) + colSums(inner) == 0]
  if (length(isolated)) {
    stop_user(say("Constructs without any path: ", "Konstruk belum terhubung dengan jalur apa pun: "), quote_list(isolated))
  }
  inner
}

# Pengurutan topologis; gagal bila ada putaran, karena PLS-SEM memerlukan
# model rekursif.
causal_order <- function(inner) {
  remaining <- rownames(inner)
  ordered <- character(0)
  while (length(remaining)) {
    incoming <- colSums(inner[remaining, remaining, drop = FALSE])
    ready <- remaining[incoming == 0]
    if (!length(ready)) {
      stop_user(say(
        "The paths form a loop between %s. Remove one of them.",
        "Jalur membentuk loop di antara %s. Hapus salah satu jalurnya.", quote_list(remaining)
      ))
    }
    ordered <- c(ordered, ready)
    remaining <- setdiff(remaining, ready)
  }
  ordered
}

# Semua rute berarah yang melewati paling sedikit satu mediator.
indirect_routes <- function(inner) {
  routes <- list()
  walk <- function(route) {
    last <- route[length(route)]
    for (target in colnames(inner)[inner[last, ] > 0]) {
      extended <- c(route, target)
      if (length(extended) > 2) routes[[length(routes) + 1]] <<- extended
      walk(extended)
    }
  }
  for (start in rownames(inner)) walk(start)
  routes
}
