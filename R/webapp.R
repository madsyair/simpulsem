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

# `texts` dan `numbers` berisi angka pilihan pengguna untuk jawaban teks.
web_import <- function(file, texts = NULL, numbers = NULL) {
  web_reply({
    survey <- parse_survey(file, answer_codes = answer_codes(texts, numbers))
    if (!length(survey$data) && !nrow(survey$answers)) no_numeric_columns(survey$ignored)
    list(columns = as.list(names(survey$data)), values = unname(as.list(survey$data)),
         ignored = rows_of(survey$ignored),
         categories = lapply(names(survey$categories), function(name) list(name = name, values = as.list(survey$categories[[name]]))),
         coded = as.list(survey$coded), answers = rows_of(survey$answers), suspects = as.list(suspect_codes(survey$data)), thousands = as.list(survey$thousands))
  })
}

rows_of <- function(table) lapply(seq_len(NROW(table)), function(k) as.list(table[k, ]))

# WebR mengirim null dari JavaScript sebagai NA.
answer_codes <- function(texts, numbers) {
  if (!all(is.na(texts))) stats::setNames(as.numeric(numbers), texts)
}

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

# Mengestimasi model sebagai calon. Calon baru menjadi hasil di web_result(),
# sehingga perhitungan yang dibatalkan tidak mencampuri hasil sebelumnya.
# Dipanggil di setiap pekerja paralel.
# `links` berisi anggota setiap konstruk: indikator, atau nama komponen bila
# `higher` benar. `terms` berisi tiga nama per interaksi. `member` berisi 1, 2,
# atau NA per responden, dan `group` nama kolom beserta kedua kelompoknya.
# Hasilnya daftar pekerjaan yang dijalankan web_job().
web_estimate <- function(values, items, links, names, modes, sizes, higher, from, to, terms, settings, member = NA, group = NULL) {
  web_reply({
    chosen <- complete_settings(settings)
    values[is.nan(values)] <- NA
    data <- as.data.frame(matrix(values, ncol = length(items)))
    names(data) <- items
    members <- split(links, rep(factor(seq_along(names)), sizes))
    model <- pls_model(
      Map(function(name, mode, member, is_higher) {
        c(list(name = name, mode = mode), stats::setNames(list(member), if (is_higher) "components" else "indicators"))
      }, names, modes, members, higher),
      Map(c, from, to), if (!all(is.na(terms))) unname(split(terms, rep(seq_len(length(terms) / 3), each = 3)))
    )
    fit <- estimate_pls(data, model, chosen$scheme, chosen$consistent, chosen$missing)
    chosen_group <- if (!all(is.na(member))) list(name = group[1], values = group[1 + member], first = group[2], second = group[3])
    pair <- if (!is.null(chosen_group)) try_groups(function() group_pair(data, model, chosen, chosen_group))
    jobs <- rbind(job_table("bootstrap", if (is_usable(fit)) chosen$bootstrap else 0), if (!is.null(pair) && is.null(pair$failed)) group_jobs(pair, chosen$bootstrap))
    web_state$pending <- list(fit = fit, settings = chosen, pair = pair, jobs = jobs, draws = vector("list", nrow(jobs)))
    list(jobs = as.list(jobs$size))
  })
}

# Hasil pekerjaan dikirim sebagai matriks datar agar cepat berpindah antarpekerja.
web_job <- function(job) {
  pending <- web_state$pending
  as.vector(t(run_job(pending$jobs[job, ], pending$fit, pending$pair, pending$settings$seed)))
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
    bootstrap <- if (any(own)) try_user(bootstrap_summary(pending$fit, do.call(rbind, pending$draws[own]), settings$level, settings$seed))
    groups <- if (!is.null(pending$pair$failed)) {
      pending$pair
    } else if (!is.null(pending$pair)) {
      summarise_groups(pending$pair, pending$jobs[!own, ], pending$draws[!own], settings)
    }
    web_state$final <- list(fit = pending$fit, settings = settings, bootstrap = bootstrap,
                            prediction = try_prediction(pending$fit, settings$seed), groups = groups)
    TRUE
  })
}

# Menyajikan hasil terakhir. Dipanggil lagi saat bahasa diganti, tanpa
# menghitung ulang.
web_present <- function(codes = "", texts = NULL, numbers = NULL) {
  web_reply({
    final <- web_state$final
    fit <- final$fit
    result <- analysis_result(fit, final$settings, final$bootstrap, final$prediction, final$groups)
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
      effects <- c(fit$paths[c(row$predictor, row$moderator, row$term), row$target], fit$product_mean[[row$term]])
      c(row, list(effects = as.list(unname(effects))))
    }) else list()
    result$higher <- !is.null(fit$model$lower)
    if (!is.null(result$ipma)) result$ipma$averages <- rows_of(result$ipma$averages)
    result$groups <- if (is.null(final$groups$failed)) final$groups[c("name", "labels", "size", "samples", "tested")]
    result$sentences <- as.list(result$sentences)
    result$script <- report_script(fit$model, final$settings, codes, answer_codes(texts, numbers), if (is.null(final$groups$failed)) final$groups)
    result
  })
}

# Skrip R yang menghitung ulang analisis dan memeriksanya dengan cSEM.
report_script <- function(model, settings, codes = "", answers = NULL, groups = NULL) {
  text <- function(x) encodeString(x, quote = "\"")
  measured <- model$measured
  constructs <- vapply(names(measured$block), function(name) {
    members <- measured$item[measured$block[[name]]]
    kind <- if (any(members %in% measured$parts)) "components" else "indicators"
    paste0("    list(name = ", text(name), ", mode = ", text(measured$mode[[name]]),
           ",\n         ", kind, " = c(", paste(text(members), collapse = ", "), "))")
  }, "")
  edges <- which(model$inner > 0, arr.ind = TRUE)
  table <- model$interactions
  terms <- if (!is.null(table)) {
    paste0("    c(", text(table$predictor), ", ", text(table$moderator), ", ", text(table$target), ")", collapse = ",\n")
  }
  paths <- paste0("    c(", text(model$constructs[edges[, 1]]), ", ", text(model$constructs[edges[, 2]]), ")")
  values <- vapply(settings, function(v) deparse(v), "")
  answer_argument <- if (length(answers)) {
    paste0(",\n  answer_codes = c(", paste(text(names(answers)), "=", answers, collapse = ", "), ")")
  }
  paste(c(
    say("# Repeats the SimpulSEM analysis. Replace data.csv with your original data file.",
        "# Mengulang analisis SimpulSEM. Ganti data.csv dengan file data asli Anda."),
    paste0("# remotes::install_github(\"madsyair/simpulsem@v", ENGINE_VERSION, "\")"),
    "library(simpulsem)", paste0("set_language(\"", current_language(), "\")"), "",
    paste0("survey <- read_survey(\"data.csv\", missing_codes = ", text(codes), answer_argument, ")"), "data <- survey$data", "",
    "model <- pls_model(", "  constructs = list(", paste(constructs, collapse = ",\n"), "  ),",
    "  paths = list(", paste(paths, collapse = ",\n"), if (is.null(terms)) "  )" else c("  ),", "  interactions = list(", terms, "  )"), ")", "",
    paste0("settings <- list(", paste(names(settings), "=", values, collapse = ", "), ")"),
    if (!is.null(groups)) {
      c(paste0("column <- ", text(groups$name)),
        paste0("group <- list(name = column, values = c(survey$data, survey$categories)[[column]], first = ", text(groups$labels[1]), ", second = ",
               text(groups$labels[2]), ")"))
    },
    paste0("result <- run_analysis(data, model, settings, cores = max(1, parallel::detectCores() - 1)", if (!is.null(groups)) ", group = group", ")"),
    "result$tables", "",
    say("# Cross-check with package cSEM: install.packages(\"cSEM\")", "# Cross-check dengan package cSEM: install.packages(\"cSEM\")"),
    "crosscheck_csem(estimate_pls(data, model, settings$scheme, settings$consistent, settings$missing))"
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

format_exact <- function(x) vapply(x, function(v) format(v, digits = 17, scientific = NA), "", USE.NAMES = FALSE)

json_string <- function(x) {
  x <- gsub("\\", "\\\\", enc2utf8(x), fixed = TRUE)
  x <- gsub("\"", "\\\"", x, fixed = TRUE)
  x <- gsub("\n", "\\n", x, fixed = TRUE)
  x <- gsub("\r", "\\r", x, fixed = TRUE)
  x <- gsub("\t", "\\t", x, fixed = TRUE)
  paste0("\"", gsub("[[:cntrl:]]", " ", x), "\"")
}
