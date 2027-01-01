# Modul moderasi dan quadratic effect (F-09).

SLOPE_LEVELS <- c(-1, 0, 1)

slope_labels <- function(interactions) {
  if (is.null(interactions)) return(character(0))
  level <- c("\u22121 SD", "mean", "+1 SD")
  unlist(lapply(seq_len(nrow(interactions)), function(k) {
    paste0(path_label(interactions$predictor[k], interactions$target[k]), " (", interactions$moderator[k], " ", level, ")")
  }))
}

# Slope X terhadap Y saat moderator berada di -1 SD, rerata, dan +1 SD. Untuk
# quadratic effect: turunan b1 X + b2 X^2 di ketiga nilai X. Bila satu
# prediktor punya beberapa moderator, moderator lain dianggap di reratanya.
simple_slopes <- function(fit) {
  table <- fit$model$interactions
  if (is.null(table)) return(numeric(0))
  unlist(lapply(seq_len(nrow(table)), function(k) {
    multiplier <- if (table$predictor[k] == table$moderator[k]) 2 else 1
    fit$paths[table$predictor[k], table$target[k]] + SLOPE_LEVELS * multiplier * fit$paths[table$term[k], table$target[k]]
  }))
}

is_quadratic <- function(interactions) interactions$predictor == interactions$moderator

judge_moderation <- function(fit, bootstrap) {
  table <- fit$model$interactions
  if (is.null(table) || is.null(bootstrap)) return(list())
  paths <- bootstrap$tables$paths
  row <- match(path_label(table$term, table$target), paths$parameter)
  code <- ifelse(includes_zero(paths[row, ]), "unsupported", ifelse(paths$estimate[row] > 0, "positive", "negative"))
  slopes <- matrix(simple_slopes(fit), nrow = length(SLOPE_LEVELS))
  text <- paste(vapply(seq_along(code), function(k) {
    paste0(moderation_text(table[k, ], code[k], all(slopes[, k] < 0)), group_text(fit, table[k, ]))
  }, ""), collapse = " ")
  list(finding("info", say("Moderation and quadratic effects", "Moderasi dan quadratic effect"), paste(text, say(
    "When there is an interaction, main effects, indirect effects, and total effects hold only at the average of the other variable. Read the simple slopes instead.",
    "Bila ada interaksi, main effect, indirect effect, dan total effect hanya berlaku pada rata-rata variabel lainnya. Baca simple slope-nya."
  )), "slopes"))
}

# Moderator dengan dua nilai (misalnya 0/1): -1 SD dan +1 SD bukan kelompok yang
# ada, jadi slope kedua kelompoknya disebutkan.
group_text <- function(fit, row) {
  item <- fit$model$indicators[[row$moderator]]
  if (is_quadratic(row) || length(item) != 1) return("")
  # Dari data mentah: missing value yang diganti rerata bukan nilai ketiga.
  values <- sort(unique(fit$raw[, item]))
  if (length(values) != 2) return("")
  values <- sort((values - fit$scaling$mean[[item]]) / fit$scaling$sd[[item]] * fit$weights[item, row$moderator])
  slope <- fit$paths[row$predictor, row$target] + values * fit$paths[row$term, row$target]
  say(" %s has only two values, so read these instead of \u22121 SD and +1 SD: the coefficient is %s in the lower group and %s in the higher group.",
      " %s hanya punya dua nilai, jadi bacalah ini sebagai ganti \u22121 SD dan +1 SD: koefisiennya %s di kelompok bernilai rendah dan %s di kelompok bernilai tinggi.",
      quote_list(row$moderator), number_text(slope[1]), number_text(slope[2]))
}

# `below`: slope negatif di semua tingkat, jadi "makin kurang positif" keliru.
moderation_text <- function(row, code, below) {
  change <- if (code == "positive") {
    if (below) say("less negative", "makin kurang negatif") else say("more positive", "makin positif")
  } else {
    if (below) say("more negative", "makin negatif") else say("less positive", "makin kurang positif")
  }
  texts <- if (is_quadratic(row)) {
    c(unsupported = say("There is no significant sign of a curve from %1$s to %3$s.",
                        "Tidak ada tanda signifikan bahwa hubungan %1$s dengan %3$s melengkung."),
      positive = say("The relationship from %1$s to %3$s curves upward: it becomes %4$s as %1$s increases.",
                     "Hubungan %1$s dengan %3$s melengkung ke atas: makin tinggi %1$s, %4$s hubungannya."),
      negative = say("The relationship from %1$s to %3$s curves downward: it becomes %4$s as %1$s increases.",
                     "Hubungan %1$s dengan %3$s melengkung ke bawah: makin tinggi %1$s, %4$s hubungannya."))
  } else {
    c(unsupported = say("There is not enough evidence that the relationship from %1$s to %3$s differs by level of %2$s.",
                        "Tidak cukup bukti bahwa hubungan %1$s dengan %3$s berbeda menurut tingkat %2$s."),
      positive = say("The higher %2$s is, the %4$s the relationship from %1$s to %3$s.",
                     "Makin tinggi %2$s, %4$s hubungan %1$s dengan %3$s."),
      negative = say("The higher %2$s is, the %4$s the relationship from %1$s to %3$s.",
                     "Makin tinggi %2$s, %4$s hubungan %1$s dengan %3$s."))
  }
  # sprintf() mengeluhkan argumen yang tidak dipakai pada kalimat quadratic.
  suppressWarnings(sprintf(texts[[code]], quote_list(row$predictor), quote_list(row$moderator), quote_list(row$target), change))
}

# Contoh kalimat laporan, bernama menurut jalurnya.
interaction_sentences <- function(model, codes, numbers) {
  table <- model$interactions
  if (is.null(table)) return(NULL)
  path <- path_label(table$term, table$target)
  row <- match(path, model$index$labels$paths)
  templates <- function(quadratic) {
    if (quadratic) {
      c(unsupported = say("There was not enough evidence of a quadratic effect of %1$s on %3$s %4$s.",
                          "Tidak ditemukan bukti yang cukup untuk quadratic effect %1$s terhadap %3$s %4$s."),
        positive = say("The quadratic effect of %1$s on %3$s was positive %4$s.", "Quadratic effect %1$s terhadap %3$s bernilai positif %4$s."),
        negative = say("The quadratic effect of %1$s on %3$s was negative %4$s.", "Quadratic effect %1$s terhadap %3$s bernilai negatif %4$s."))
    } else {
      c(unsupported = say("There was not enough evidence that %2$s moderates the relationship between %1$s and %3$s %4$s.",
                          "Tidak ditemukan bukti yang cukup bahwa %2$s memoderasi hubungan %1$s dengan %3$s %4$s."),
        positive = say("%2$s positively moderated the relationship between %1$s and %3$s %4$s.",
                       "%2$s memoderasi hubungan %1$s dengan %3$s secara positif %4$s."),
        negative = say("%2$s negatively moderated the relationship between %1$s and %3$s %4$s.",
                       "%2$s memoderasi hubungan %1$s dengan %3$s secara negatif %4$s."))
    }
  }
  sentences <- vapply(seq_along(row), function(k) {
    suppressWarnings(sprintf(templates(is_quadratic(table)[k])[[codes[row[k]]]], table$predictor[k], table$moderator[k], table$target[k], numbers[row[k]]))
  }, "")
  stats::setNames(sentences, path)
}

moderation_module <- function() {
  module(
    "moderation", stage = "structural",
    tables = function() {
      list(slopes = list(
        title = "Simple slopes",
        note = say(
          "The relationship at a low (\u22121 SD), average, and high (+1 SD) level of the variable in brackets.",
          "Hubungan pada tingkat rendah (\u22121 SD), rata-rata (mean), dan tinggi (+1 SD) dari variabel di dalam kurung."
        ),
        columns = parameter_columns()
      ))
    },
    data = function(result) list(slopes = parameter_table(result, "slopes")),
    findings = function(result) if (result$sound) judge_moderation(result$fit, result$bootstrap)
  )
}
