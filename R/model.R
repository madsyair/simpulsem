#' Menyusun spesifikasi model
#'
#' Memeriksa daftar konstruk dan jalur, lalu mengubahnya menjadi matriks yang
#' dipakai semua algoritma. Kesalahan model dilaporkan dengan nama konstruk
#' atau indikator yang bermasalah.
#'
#' @param constructs Daftar konstruk. Setiap unsur adalah `list` berisi `name`,
#'   `mode` (`"reflective"` atau `"formative"`), dan `indicators`. Konstruk
#'   formatif boleh memuat `global`, yaitu kolom pertanyaan keseluruhan untuk
#'   redundancy analysis.
#' @param paths Daftar pasangan `c(dari, ke)`.
#' @param interactions Daftar vektor `c(prediktor, moderator, tujuan)` untuk
#'   moderasi, atau `c(X, X, tujuan)` untuk quadratic effect. Prediktor dan
#'   moderator masing-masing harus punya jalur ke tujuan. Interaksi tiga arah
#'   ditulis `c(prediktor, moderator, tujuan, moderator_kedua)` dan memerlukan
#'   ketiga interaksi dua arahnya.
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
pls_model <- function(constructs, paths, interactions = NULL) {
  if (length(constructs) < 2) stop_user(say("The model needs at least two constructs.", "Model memerlukan paling sedikit dua konstruk."))
  names <- vapply(constructs, function(k) as_text(k$name), "")
  check_construct_names(names)
  parts <- lapply(constructs, function(k) as.character(unlist(k$components)))
  check_components(names, parts)
  higher <- lengths(parts) > 0
  indicators <- lapply(constructs, function(k) as.character(unlist(k$indicators)))
  check_indicators(names[!higher], indicators[!higher])
  check_part_names(unlist(parts), unlist(indicators[!higher]))
  indicators[higher] <- parts[higher]
  modes <- vapply(constructs, function(k) as_text(k$mode), "")
  check_modes(names, modes)

  is_part <- names %in% unlist(parts)
  component_path <- Filter(function(path) any(trimws(as.character(unlist(path))) %in% names[is_part]), paths)
  if (length(component_path)) {
    stop_user(say("A component of a higher-order construct cannot have its own path: ",
                  "Komponen higher-order construct tidak boleh punya jalur sendiri: "), quote_list(unlist(component_path[[1]])))
  }
  model <- build_model(names[!is_part], modes[!is_part], indicators[!is_part], path_matrix(names[!is_part], paths))
  if (any(higher)) model$lower <- component_model(model, names, modes, indicators, parts)
  model <- add_interactions(model, interactions)
  model$routes <- indirect_routes(model$inner)
  model$moderated <- moderated_routes(model)
  model$measured <- measured_blocks(model)
  model$globals <- global_items(constructs, names, modes, indicators, parts)
  model$raw_items <- if (is.null(model$lower)) model$item else model$lower$item
  model$index <- parameter_index(model)
  model
}

# Model satu tingkat: konstruk, bloknya, dan jalurnya.
build_model <- function(names, modes, indicators, inner) {
  item <- unlist(indicators)
  block <- rep(seq_along(names), lengths(indicators))
  outer <- matrix(0, length(item), length(names), dimnames = list(item, names))
  outer[cbind(seq_along(item), block)] <- 1
  structure(
    list(
      constructs = names, nodes = names, structure = inner,
      mode = stats::setNames(modes, names),
      indicators = stats::setNames(indicators, names),
      item = item,
      block = split(seq_along(item), factor(block, seq_along(names), names)),
      outer = outer,
      inner = inner,
      order = causal_order(inner),
      endogenous = names[colSums(inner) > 0],
      exogenous = names[colSums(inner) == 0]
    ),
    class = "pls_model"
  )
}

# Tahap pertama disjoint two-stage (Sarstedt dkk., 2019): higher-order
# construct diganti komponennya, yang mewarisi semua jalurnya (F-10).
component_model <- function(model, names, modes, indicators, parts) {
  used <- unlist(parts)
  keep <- c(which(lengths(parts) == 0 & !names %in% used), match(used, names))
  expand <- function(name) if (length(parts[[match(name, names)]])) parts[[match(name, names)]] else name
  inner <- matrix(0, length(keep), length(keep), dimnames = list(names[keep], names[keep]))
  edges <- which(model$inner > 0, arr.ind = TRUE)
  for (k in seq_len(nrow(edges))) {
    inner[expand(model$constructs[edges[k, 1]]), expand(model$constructs[edges[k, 2]])] <- 1
  }
  build_model(names[keep], modes[keep], indicators[keep], inner)
}

# Istilah interaksi ditambahkan sebagai prediktor baru di `structure`. Istilah
# ini tidak ikut algoritma PLS, yang memakai `inner` (F-09).
interaction_name <- function(predictor, moderator, second = rep(NA, length(predictor))) {
  name <- ifelse(predictor == moderator, paste0(predictor, "\u00b2"), paste(predictor, "\u00d7", moderator))
  three <- !is.na(second)
  name[three] <- paste(name[three], "\u00d7", second[three])
  name
}

# Setiap istilah sekali saja, walau memengaruhi beberapa konstruk tujuan.
unique_terms <- function(interactions) interactions[!duplicated(interactions$term), ]

# Hasil kali skor setiap istilah interaksi; satu kolom per istilah.
term_products <- function(scores, terms) {
  products <- scores[, terms$predictor, drop = FALSE] * scores[, terms$moderator, drop = FALSE]
  three <- which(is_three_way(terms))
  products[, three] <- products[, three, drop = FALSE] * scores[, terms$second[three], drop = FALSE]
  colnames(products) <- terms$term
  products
}

add_interactions <- function(model, interactions) {
  if (!length(interactions)) return(model)
  parts <- lapply(interactions, function(part) trimws(as.character(unlist(part))))
  for (part in parts) check_interaction(model, part)
  check_lower_order(parts)
  table <- as.data.frame(do.call(rbind, lapply(parts, `length<-`, 4)))
  names(table) <- c("predictor", "moderator", "target", "second")
  # X × M dan M × X adalah istilah yang sama.
  key <- vapply(parts, function(part) paste(sort(part[-3]), collapse = "\r"), "")
  if (anyDuplicated(paste(key, table$target, sep = "\r"))) {
    stop_user(say("The same interaction appears twice.", "Ada interaksi yang sama dua kali."))
  }
  first <- match(key, key)
  table$term <- interaction_name(table$predictor, table$moderator, table$second)[first]
  terms <- unique(table$term)
  if (length(terms) < length(unique(key))) {
    stop_user(say("Two different interactions would get the same name. Rename one of the constructs.",
                  "Dua interaksi yang berbeda akan bernama sama. Ganti nama salah satu konstruknya."))
  }
  taken <- intersect(terms, model$constructs)
  if (length(taken)) {
    stop_user(say("Rename this construct, its name is used by an interaction: ",
                  "Ganti nama konstruk ini karena dipakai interaksi: "), quote_list(taken))
  }
  model$interactions <- table
  model$nodes <- c(model$constructs, terms)
  size <- length(model$nodes)
  structure <- matrix(0, size, size, dimnames = list(model$nodes, model$nodes))
  structure[model$constructs, model$constructs] <- model$inner
  structure[cbind(table$term, table$target)] <- 1
  model$structure <- structure
  model
}

check_interaction <- function(model, part) {
  component <- intersect(part, setdiff(model$lower$constructs, model$constructs))
  if (length(component)) {
    stop_user(say("Use the higher-order construct instead of its component in an interaction: ",
                  "Dalam interaksi, pakai higher-order construct-nya, bukan komponennya: "), quote_list(component))
  }
  if (!length(part) %in% 3:4 || !all(part %in% model$constructs)) {
    stop_user(say("An interaction refers to a construct that does not exist: ", "Interaksi merujuk ke konstruk yang tidak ada: "), quote_list(part))
  }
  if (length(part) == 4 && anyDuplicated(part[-3])) {
    stop_user(say("A three-way interaction needs three different constructs: ", "Interaksi tiga arah memerlukan tiga konstruk yang berbeda: "), quote_list(part[-3]))
  }
  sources <- unique(part[-3])
  if (!all(model$inner[sources, part[3]] > 0)) {
    stop_user(say(
      "An interaction needs the main effects too. Add a path from %s to \"%s\".",
      "Interaksi memerlukan main effect-nya juga. Tambahkan jalur dari %s ke \"%s\".",
      quote_list(sources[model$inner[sources, part[3]] == 0]), part[3]
    ))
  }
}

# Interaksi tiga arah tanpa ketiga interaksi dua arahnya akan menyerap pengaruh yang hilang (F-28).
check_lower_order <- function(parts) {
  two <- Filter(function(part) length(part) == 3, parts)
  known <- vapply(two, function(part) paste(c(sort(part[1:2]), part[3]), collapse = "\r"), "")
  for (part in Filter(function(part) length(part) == 4, parts)) {
    needed <- utils::combn(part[-3], 2)
    absent <- !apply(needed, 2, function(pair) paste(c(sort(pair), part[3]), collapse = "\r")) %in% known
    if (any(absent)) {
      stop_user(say("A three-way interaction on \"%s\" also needs these two-way interactions: ",
                    "Interaksi tiga arah terhadap \"%s\" juga memerlukan interaksi dua arah berikut: ", part[3]),
                quote_list(interaction_name(needed[1, absent], needed[2, absent])))
    }
  }
}

# Skor komponen disimpan bersama indikator menurut nama, jadi namanya harus beda.
check_part_names <- function(parts, items) {
  clash <- intersect(parts, items)
  if (length(clash)) {
    stop_user(say("A component cannot have the same name as an indicator. Rename the construct: ",
                  "Nama komponen tidak boleh sama dengan nama indikator. Ganti nama konstruk: "), quote_list(clash))
  }
}

# Pertanyaan global setiap konstruk formatif; kolomnya tidak boleh ikut menjadi indikator.
global_items <- function(constructs, names, modes, indicators, parts) {
  items <- stats::setNames(lapply(constructs, function(k) trimws(as.character(unlist(k$global)))), names)
  given <- vapply(items, function(x) length(x) > 0 && any(nzchar(x)), NA)
  if (!any(given)) return(NULL)
  wrong <- names[given & modes != "formative"]
  if (length(wrong)) {
    stop_user(say("Only a formative construct can have an overall question: ", "Hanya konstruk formatif yang dapat punya pertanyaan global: "), quote_list(wrong))
  }
  if (any(lengths(items[given]) > 1)) stop_user(say("Choose one overall question per construct.", "Pilih satu pertanyaan global per konstruk."))
  used <- intersect(unlist(items[given]), setdiff(unlist(indicators), unlist(parts)))
  if (length(used)) {
    stop_user(say("This question is already an indicator, so it cannot also be the overall question: ",
                  "Pertanyaan ini sudah menjadi indikator, jadi tidak dapat sekaligus menjadi pertanyaan global: "), quote_list(used))
  }
  items[given]
}

check_modes <- function(names, modes) {
  bad_mode <- !modes %in% c("reflective", "formative")
  if (any(bad_mode)) {
    stop_user(say("Unknown measurement type for: ", "Jenis pengukuran tidak dikenal pada konstruk: "), quote_list(names[bad_mode]))
  }
}

check_components <- function(names, parts) {
  higher <- names[lengths(parts) > 0]
  used <- unlist(parts)
  unknown <- setdiff(used, names)
  if (length(unknown)) stop_user(say("Components that do not exist: ", "Komponen yang tidak ada: "), quote_list(unknown))
  if (any(lengths(parts) == 1)) {
    stop_user(say("A higher-order construct needs at least two components: ", "Higher-order construct memerlukan paling sedikit dua komponen: "),
              quote_list(names[lengths(parts) == 1]))
  }
  if (length(intersect(used, higher))) {
    stop_user(say("A higher-order construct cannot be a component of another one: ",
                  "Higher-order construct tidak boleh menjadi komponen higher-order construct lain: "), quote_list(intersect(used, higher)))
  }
  if (anyDuplicated(used)) {
    stop_user(say("A construct can be a component of only one higher-order construct: ",
                  "Satu konstruk hanya boleh menjadi komponen satu higher-order construct: "), quote_list(unique(used[duplicated(used)])))
  }
}

# Blok indikator semua tingkat: konstruk utama, lalu komponennya. Urutan ini
# juga urutan loading dan weight di parameter_values().
measured_blocks <- function(model) {
  parts <- if (is.null(model$lower)) character(0) else setdiff(model$lower$constructs, model$constructs)
  items <- c(model$indicators, model$lower$indicators[parts])
  list(item = unlist(items, use.names = FALSE), mode = c(model$mode, model$lower$mode[parts]), parts = parts,
       block = split(seq_along(unlist(items)), factor(rep(seq_along(items), lengths(items)), seq_along(items), names(items))))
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
  if (count_routes(inner) > MAX_ROUTES) {
    stop_user(say(
      "The model has more than %d indirect paths. Remove paths that theory does not support.",
      "Model punya lebih dari %d jalur tidak langsung. Kurangi jalur yang tidak didukung teori.", MAX_ROUTES
    ))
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

# Tabel istilah interaksi yang membuat jalur `from` ke `to` hanya berlaku pada
# rerata variabel lain. Hasilnya nama variabel itu; kosong bila tidak bersyarat.
conditioned_on <- function(model, from, to) {
  table <- model$interactions
  # Interaksi tiga arah selalu disertai interaksi dua arahnya, jadi tidak menambah nama.
  rows <- table[table$target == to & !is_three_way(table) & (table$predictor == from | table$moderator == from), ]
  unique(ifelse(rows$predictor == from, rows$moderator, rows$predictor))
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

# Rute tidak langsung yang ruasnya dimoderasi, satu unsur per pasangan rute dan
# moderator (F-25). `terms` berisi nomor istilah interaksi di setiap ruas, NA bila
# ruas itu tidak dimoderasi oleh moderator ini. `linear` berarti hanya satu ruas
# yang dimoderasi, sehingga indirect effect berubah lurus menurut moderator dan
# punya satu index; bila ruas lain dimoderasi konstruk lain (`others`), index itu
# hanya berlaku pada rata-rata konstruk tersebut. Rute yang memuat quadratic effect atau interaksi tiga arah tidak ikut.
moderated_routes <- function(model) {
  if (is.null(model$interactions)) return(list())
  found <- lapply(model$routes, function(route) {
    from <- route[-length(route)]
    to <- route[-1]
    moderators <- Map(function(a, b) conditioned_on(model, a, b), from, to)
    if (any(unlist(Map(`%in%`, from, moderators))) || any(mapply(in_three_way, from, to, MoreArgs = list(model = model)))) return(NULL)
    lapply(unique(unlist(moderators, use.names = FALSE)), function(moderator) {
      terms <- mapply(function(a, b) interaction_node(model, a, moderator, b), from, to, USE.NAMES = FALSE)
      # Moderator lain di ruas yang berbeda ikut menentukan besarnya index.
      others <- setdiff(unique(unlist(moderators[is.na(terms)], use.names = FALSE)), moderator)
      list(route = route, moderator = moderator, from = match(from, model$nodes), to = match(to, model$nodes), terms = terms,
           linear = sum(!is.na(terms)) == 1, others = others)
    })
  })
  without_mirrors(unlist(found, recursive = FALSE), model$interactions)
}

# Interaksi X dan W bersifat simetris: index X -> M -> Y (W) sama persis dengan
# index W -> M -> Y (X). Yang dipertahankan berangkat dari prediktor pilihan pengguna.
without_mirrors <- function(moderated, interactions) {
  keys <- vapply(moderated, function(m) {
    if (!m$linear) return(paste(c(m$route, m$moderator), collapse = "\r"))
    k <- which(!is.na(m$terms))
    paste(c(paste(m$from, m$to)[-k], paste(m$terms[k], m$to[k])), collapse = "\r")
  }, "")
  chosen <- vapply(moderated, function(m) any(interactions$predictor == m$route[1] & interactions$moderator == m$moderator), NA)
  keep <- order(!chosen)[!duplicated(keys[order(!chosen)])]
  moderated[sort(keep)]
}

# Apakah jalur ini dimoderasi oleh interaksi tiga arah?
in_three_way <- function(from, to, model) {
  table <- model$interactions
  any(table$target == to & is_three_way(table) & (table$predictor == from | table$moderator == from | table$second == from))
}

interaction_node <- function(model, one, other, target) {
  table <- model$interactions
  same <- (table$predictor == one & table$moderator == other) | (table$predictor == other & table$moderator == one)
  row <- which(table$target == target & !is_three_way(table) & same)
  if (length(row)) match(table$term[row], model$nodes) else NA_integer_
}
