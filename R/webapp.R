# Jembatan antara antarmuka peramban dan mesin statistik. Fungsi web_* dipanggil
# oleh app/js/engine.js di R versi WebAssembly. Masukan berupa vektor datar
# supaya tidak bergantung pada paket JSON; keluaran berupa teks JSON.
web_state <- new.env(parent = emptyenv())

# Menangkap galat pengguna sebagai data; galat lain dibiarkan naik.
web_reply <- function(code) {
  to_json(tryCatch(list(ok = TRUE, value = code), simpulsem_user_error = function(e) {
    list(ok = FALSE, message = conditionMessage(e))
  }))
}

# `any` benar untuk file kedua, yang boleh berisi teks saja.
web_import <- function(file, any = FALSE) {
  web_reply({
    survey <- parse_survey(file)
    if (!any && !length(survey$data) && !nrow(survey$answers)) no_numeric_columns(survey$ignored)
    list(columns = survey$table, line = survey$line,
         ignored = rows_of(survey$ignored),
         coded = as.list(survey$coded), answers = rows_of(survey$answers), suspects = as.list(suspect_codes(survey$data)), thousands = as.list(survey$thousands))
  })
}

rows_of <- function(table) lapply(seq_len(NROW(table)), function(k) as.list(table[k, ]))

web_example <- function() {
  web_reply({
    example <- example_survey()
    model <- example$model
    list(
      columns = as.list(names(example$data)), values = unname(as.list(example$data)),
      constructs = lapply(model$constructs, function(name) {
        list(name = name, mode = model$mode[[name]], indicators = as.list(model$indicators[[name]]))
      }),
      paths = lapply(seq_len(nrow(model$index$edges)), function(k) as.list(model$constructs[model$index$edges[k, ]]))
    )
  })
}

# Menyusun model dari vektor datar kiriman antarmuka.
web_model <- function(links, names, modes, sizes, higher, from, to, terms, globals = "") {
  members <- split(links, rep(factor(seq_along(names)), sizes))
  pls_model(
    Map(function(name, mode, member, is_higher, global) {
      c(list(name = name, mode = mode, global = if (nzchar(global)) global), stats::setNames(list(member), if (is_higher) "components" else "indicators"))
    }, names, modes, members, higher, globals),
    Map(c, from, to), if (!all(is.na(terms))) lapply(unname(split(terms, rep(seq_len(length(terms) / 4), each = 4))), function(part) part[nzchar(part)])
  )
}

# Mencatat model pembanding ke-`position` sebelum web_estimate(). Model yang
# belum lengkap dicatat sebagai galat dan menjadi temuan di hasil.
web_rival <- function(position, name, links, names, modes, sizes, higher, from, to, terms) {
  web_reply({
    if (position == 1) web_state$rivals <- list()
    web_state$rivals[[name]] <- in_both_languages(function() web_model(links, names, modes, sizes, higher, from, to, terms))
    TRUE
  })
}

# Mengestimasi model sebagai calon. Calon baru menjadi hasil di web_result(),
# sehingga perhitungan yang dibatalkan tidak mencampuri hasil sebelumnya.
# Dipanggil di setiap pekerja paralel.
# `links` berisi anggota setiap konstruk: indikator, atau nama komponen bila
# `higher` benar. `terms` berisi empat nama per interaksi: prediktor, moderator,
# tujuan, dan moderator kedua atau "". `member` berisi 1, 2,
# dan seterusnya, atau NA, per responden. `group` berisi nama kolom, kelompok
# yang dibandingkan, lalu labelnya (misalnya 1, 2, Laki-laki, Perempuan).
# `low` dan `high` adalah batas jawaban setiap indikator, NA bila tidak diketahui.
# `globals` berisi kolom pertanyaan global setiap konstruk, atau "".
# `rivals` adalah banyaknya model pembanding yang sudah dicatat web_rival().
# Hasilnya daftar pekerjaan yang dijalankan web_job().
web_estimate <- function(values, items, links, names, modes, sizes, higher, from, to, terms, settings, member = NA, group = NULL,
                         low = NA, high = NA, globals = "", rivals = 0) {
  web_reply({
    known <- is.finite(low) & is.finite(high)
    if (any(known)) settings$scales <- stats::setNames(Map(c, low[known], high[known]), items[known])
    chosen <- complete_settings(settings)
    values[is.nan(values)] <- NA
    data <- as.data.frame(matrix(values, ncol = length(items)))
    names(data) <- items
    model <- web_model(links, names, modes, sizes, higher, from, to, terms, globals)
    fit <- estimate_model(data, model, chosen)
    codes <- utils::head(group[-1], length(group) %/% 2)
    titles <- utils::tail(group, length(codes))
    chosen_group <- if (!all(is.na(member))) list(name = group[1], values = titles[member], groups = titles)
    pair <- if (!is.null(chosen_group)) in_both_languages(function() group_set(data, model, chosen, chosen_group))
    others <- if (rivals > 0 && is_usable(fit)) rival_fits(data, web_state$rivals[seq_len(rivals)], chosen)
    jobs <- rbind(
      job_table("bootstrap", if (is_usable(fit)) chosen$bootstrap else 0),
      if (!is.null(pair) && is.null(pair$failed)) group_set_jobs(pair, chosen$bootstrap), extra_jobs(fit, chosen)
    )
    compared <- rival_jobs(fit, others)
    jobs <- rbind(jobs, compared[names(jobs)])
    web_state$pending <- list(fit = fit, rivals = others, compared = compared, models = if (rivals > 0) web_state$rivals[seq_len(rivals)],
                              settings = chosen, pair = pair, codes = codes, jobs = jobs, draws = vector("list", nrow(jobs)))
    list(jobs = as.list(jobs$size))
  })
}

# Hasil pekerjaan dikirim sebagai matriks datar agar cepat berpindah antarpekerja.
web_job <- function(job) {
  pending <- web_state$pending
  row <- pending$jobs[job, ]
  if (row$kind == "rival") return(as.vector(rival_chunk(pending$compared[row$chunk, ], pending$fit, pending$rivals, pending$settings$seed)))
  if (row$kind == "bootstrap") return(as.vector(t(run_job(row, pending$fit, NULL, pending$settings$seed))))
  as.vector(t(if (row$kind %in% EXTRA_KINDS) extra_job(row, pending$fit, pending$settings) else group_set_job(row, pending$pair, pending$settings$seed)))
}

# Koefisien jalur calon model menurut urutan jalurnya; dipakai untuk
# membandingkan hasil dengan dan tanpa penghapusan responden.
web_paths <- function() {
  web_reply({
    fit <- web_state$pending$fit
    if (!is_usable(fit)) stop_user("")
    edges <- fit$model$index$edges
    list(n = fit$n, paths = as.list(unname(fit$paths[cbind(fit$model$nodes[edges[, 1]], fit$model$nodes[edges[, 2]])])))
  })
}

web_store <- function(job, draws) {
  web_reply({
    web_state$pending$draws[[job]] <- matrix(draws, nrow = web_state$pending$jobs$size[job], byrow = TRUE)
    TRUE
  })
}

web_result <- function() {
  web_reply({
    pending <- web_state$pending
    settings <- pending$settings
    own <- pending$jobs$kind == "bootstrap"
    extra <- pending$jobs$kind %in% EXTRA_KINDS
    rival <- pending$jobs$kind == "rival"
    bootstrap <- if (any(own)) try_user(bootstrap_summary(pending$fit, do.call(rbind, pending$draws[own]), settings$level, settings$seed))
    groups <- if (!is.null(pending$pair$failed)) {
      pending$pair
    } else if (!is.null(pending$pair)) {
      summarise_group_set(pending$pair, pending$jobs[!own & !extra & !rival, ], pending$draws[!own & !extra & !rival], settings)
    }
    prediction <- try_prediction(pending$fit, settings$seed)
    extras <- c(summarise_extras(pending$fit, settings, pending$jobs[extra, ], pending$draws[extra]),
                list(rivals = rival_summary(pending$fit, pending$rivals, pending$compared, pending$draws[rival], prediction)))
    web_state$final <- list(fit = pending$fit, settings = settings, bootstrap = bootstrap,
                            prediction = prediction, groups = groups, codes = pending$codes, extras = extras, models = pending$models)
    TRUE
  })
}

# Menyajikan hasil terakhir. Dipanggil lagi saat bahasa diganti, tanpa
# menghitung ulang. `preparation` berisi kode R yang menyiapkan data.
web_present <- function(preparation = NULL) {
  web_reply({
    final <- web_state$final
    fit <- final$fit
    result <- analysis_result(fit, final$settings, final$bootstrap, final$prediction, final$groups, final$extras)
    result$tables <- display_tables(result$tables, result$statuses)
    result$statuses <- NULL
    result$sample$missing_share <- NULL
    edges <- fit$model$index$edges
    result$answers <- lapply(seq_len(nrow(edges)), function(k) {
      c(list(edge = fit$model$nodes[edges[k, ]]), as.list(result$answers[k, ]))
    })
    table <- fit$model$interactions
    result$interactions <- if (!is.null(table)) lapply(seq_len(nrow(table)), function(k) {
      row <- as.list(table[k, ])
      if (is_three_way(row)) return(c(row, list(lines = three_way_lines(fit, table[k, ]))))
      row$second <- NULL
      effects <- c(fit$paths[c(row$predictor, row$moderator, row$term), row$target], fit$product_mean[[row$term]])
      c(row, list(effects = as.list(unname(effects))))
    }) else list()
    result$higher <- !is.null(fit$model$lower)
    if (!is.null(result$ipma)) result$ipma$averages <- rows_of(result$ipma$averages)
    result$nca <- nca_drawing(final$extras$nca, final$settings, is_sound(fit, final$bootstrap))
    result$groups <- if (is.null(final$groups$failed)) final$groups[c("name", "labels", "size", "samples", "tested")]
    result$models <- as.list(names(final$models))
    result$sentences <- as.list(result$sentences)
    # Script membandingkan isi datanya, bukan labelnya.
    result$script <- report_script(fit$model, final$settings, preparation,
                                   if (!is.null(final$groups) && is.null(final$groups$failed)) list(name = final$groups$name, labels = final$codes), final$models)
    result
  })
}

# Tinggi (pada X rata-rata) dan slope keempat garis grafik interaksi tiga arah.
# Hasil kali dikurangi reratanya, seperti di fit_interactions().
three_way_lines <- function(fit, row) {
  w <- THREE_WAY_LEVELS[, 1]
  z <- THREE_WAY_LEVELS[, 2]
  node <- function(a, b) fit$model$nodes[interaction_node(fit$model, a, b, row$target)]
  pairs <- c(node(row$predictor, row$moderator), node(row$predictor, row$second), node(row$moderator, row$second))
  beta <- fit$paths[, row$target]
  height <- w * beta[[row$moderator]] + z * beta[[row$second]] + w * z * beta[[pairs[3]]] - sum(beta[c(pairs, row$term)] * fit$product_mean[c(pairs, row$term)])
  slope <- three_way_slopes(fit, row)
  lapply(seq_along(w), function(k) list(moderator = w[k], second = z[k], height = height[k], slope = slope[k]))
}

# Bahan grafik NCA dan cIPMA.
# `sound` salah berarti pengukurannya belum layak, jadi tidak ada syarat yang ditandai.
nca_drawing <- function(nca, settings, sound) {
  if (is.null(nca$plots)) return(NULL)
  necessary <- sound & nca_necessary(nca$table)
  if (!is.null(nca$map)) nca$map$necessary <- sound & nca$map$necessary
  list(
    plots = Map(function(plot, needed, effect, p) {
      plot[c("x", "y", "peer_x", "peer_y")] <- lapply(plot[c("x", "y", "peer_x", "peer_y")], as.list)
      plot$line <- as.list(plot$line)
      c(plot, list(necessary = needed, effect = effect, p = p))
    }, nca$plots, necessary, nca$table$effect, nca$table$p),
    map = if (!is.null(nca$map)) rows_of(nca$map), goal = settings$nca_target, samples = nca$samples, sound = sound
  )
}

# Kode R yang menyusun satu model.
model_script <- function(model, name) {
  text <- function(x) encodeString(x, quote = "\"")
  measured <- model$measured
  constructs <- vapply(names(measured$block), function(name) {
    members <- measured$item[measured$block[[name]]]
    kind <- if (any(members %in% measured$parts)) "components" else "indicators"
    paste0("    list(name = ", text(name), ", mode = ", text(measured$mode[[name]]),
           ",\n         ", kind, " = c(", paste(text(members), collapse = ", "), ")",
           if (length(model$globals[[name]])) paste0(", global = ", text(model$globals[[name]])), ")")
  }, "")
  edges <- which(model$inner > 0, arr.ind = TRUE)
  table <- model$interactions
  terms <- if (!is.null(table)) {
    paste0("    c(", text(table$predictor), ", ", text(table$moderator), ", ", text(table$target),
           ifelse(is_three_way(table), paste0(", ", text(table$second)), ""), ")", collapse = ",\n")
  }
  paths <- paste0("    c(", text(model$constructs[edges[, 1]]), ", ", text(model$constructs[edges[, 2]]), ")")
  c(paste(name, "<- pls_model("), "  constructs = list(", paste(constructs, collapse = ",\n"), "  ),",
    "  paths = list(", paste(paths, collapse = ",\n"), if (is.null(terms)) "  )" else c("  ),", "  interactions = list(", terms, "  )"), ")")
}

# Skrip R yang menghitung ulang analisis dan memeriksanya dengan cSEM.
# `preparation` ditulis aplikasi (app/js/prepare) dan membaca data.csv yang ikut
# diunduh; tanpa itu datanya dibaca dengan read_survey().
report_script <- function(model, settings, preparation = NULL, groups = NULL, rivals = NULL) {
  if (is.null(preparation)) preparation <- "data <- read_survey(\"data.csv\")$data"
  text <- function(x) encodeString(x, quote = "\"")
  rivals <- Filter(function(other) is.null(other$failed), rivals)
  values <- vapply(settings, function(v) paste(trimws(deparse(v, width.cutoff = 500)), collapse = " "), "")
  paste(c(
    say("# Repeats the SimpulSEM analysis from the original data in data.csv.",
        "# Mengulang analisis SimpulSEM dari data asli di data.csv."),
    paste0("# remotes::install_github(\"madsyair/simpulsem@v", ENGINE_VERSION, "\")"),
    "library(simpulsem)", paste0("set_language(\"", current_language(), "\")"), "",
    preparation, "",
    model_script(model, "model"), "",
    if (length(rivals)) c("rivals <- list()", unlist(Map(function(other, name) model_script(other, paste0("rivals[[", text(name), "]]")), rivals, names(rivals))), ""),
    paste0("settings <- list(", paste(names(settings), "=", values, collapse = ", "), ")"),
    if (!is.null(groups)) {
      c(paste0("column <- ", text(groups$name)),
        paste0("group <- list(name = column, values = data[[column]], groups = c(", paste(text(groups$labels), collapse = ", "), "))"))
    },
    paste0("result <- run_analysis(data, model, settings, cores = max(1, parallel::detectCores() - 1)", if (!is.null(groups)) ", group = group",
           if (length(rivals)) ", rivals = rivals", ")"),
    "result$tables", "",
    say("# Cross-check with package cSEM: install.packages(\"cSEM\")", "# Cross-check dengan package cSEM: install.packages(\"cSEM\")"),
    method_of(settings)$crosscheck
  ), collapse = "\n")
}

# Penulis JSON kecil: list bernama menjadi objek, list tanpa nama dan vektor
# lebih dari satu nilai menjadi larik, nilai tunggal menjadi skalar.
to_json <- function(x) {
  if (is.null(x)) return("null")
  if (is.list(x)) {
    parts <- vapply(x, to_json, "")
    if (is.null(names(x))) return(paste0("[", paste(parts, collapse = ","), "]"))
    return(paste0("{", paste0(json_string(names(x)), ":", parts, collapse = ","), "}"))
  }
  parts <- if (is.logical(x)) {
    ifelse(is.na(x), "null", ifelse(x, "true", "false"))
  } else if (is.numeric(x)) {
    ifelse(is.finite(x), format_exact(x), "null")
  } else {
    ifelse(is.na(x), "null", json_string(as.character(x)))
  }
  if (length(x) == 1) parts else paste0("[", paste(parts, collapse = ","), "]")
}

# 17 angka bermakna cukup untuk memulihkan bilangan yang sama.
format_exact <- function(x) sprintf("%.17g", x)

json_string <- function(x) {
  x <- gsub("\\", "\\\\", enc2utf8(x), fixed = TRUE)
  x <- gsub("\"", "\\\"", x, fixed = TRUE)
  x <- gsub("\n", "\\n", x, fixed = TRUE)
  x <- gsub("\r", "\\r", x, fixed = TRUE)
  x <- gsub("\t", "\\t", x, fixed = TRUE)
  paste0("\"", gsub("[[:cntrl:]]", " ", x), "\"")
}
