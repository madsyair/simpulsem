# Modul moderasi dan quadratic effect (F-09).

is_quadratic <- function(interactions) interactions$predictor == interactions$moderator

# Koreksi PLSc atas hasil kali konstruk berbeda cukup memerlukan galat yang bebas;
# pangkat dua sebuah konstruk juga memerlukan bentuk sebaran galatnya (F-29).
judge_normal_error <- function(fit) {
  table <- fit$model$interactions
  if (is.null(table) || !is_corrected(fit) || !any(table$predictor == table$moderator)) return(list())
  list(finding("info", say("PLSc and quadratic effects", "PLSc dan quadratic effect"), say(
    paste("For a quadratic effect, PLSc also assumes that the measurement errors are normally distributed.",
          "With very skewed answers, compare the result with PLS-SEM and report both."),
    paste("Untuk quadratic effect, PLSc juga mengandaikan measurement error berdistribusi normal.",
          "Bila jawabannya sangat menceng, bandingkan dengan hasil PLS-SEM dan laporkan keduanya.")
  )))
}

# Koefisien PLSc berlaku untuk konstruk tanpa galat, sedangkan prediksi memakai
# skor yang bergalat; pada hasil kali skor selisihnya paling terasa.
judge_corrected_prediction <- function(result) {
  if (is.null(result$fit$model$interactions) || !is_corrected(result$fit) || !NROW(result$prediction)) return(list())
  list(finding("info", say("PLSc and prediction with interactions", "PLSc dan prediksi dengan interaksi"), say(
    paste("PLSc estimates relationships between constructs without measurement error, but predictions use scores that contain it.",
          "With interactions, PLSc can therefore predict worse than the same model without them. Use PLS-SEM when prediction is the goal."),
    paste("PLSc menaksir hubungan antarkonstruk tanpa measurement error, sedangkan prediksinya memakai skor yang memuat error itu.",
          "Karena itu, dengan interaksi, prediksi PLSc dapat lebih buruk daripada model tanpa interaksi. Pakai PLS-SEM bila tujuannya prediksi.")
  ), "prediction"))
}

# Konstruk ketiga bagi setiap interaksi dua arah yang menjadi bagian interaksi tiga
# arah: interaksi itu hanya berlaku pada rata-rata konstruk ini, jadi dijelaskan
# bersama interaksi tiga arahnya.
three_way_partners <- function(table) {
  three <- which(is_three_way(table))
  lapply(seq_len(nrow(table)), function(k) {
    pair <- c(table$predictor[k], table$moderator[k])
    if (k %in% three || pair[1] == pair[2]) return(character(0))
    unlist(lapply(three[table$target[three] == table$target[k]], function(j) {
      members <- c(table$predictor[j], table$moderator[j], table$second[j])
      if (all(pair %in% members)) setdiff(members, pair)
    }))
  })
}

judge_moderation <- function(fit, bootstrap) {
  table <- fit$model$interactions
  if (is.null(table) || is.null(bootstrap)) return(list())
  paths <- bootstrap$tables$paths
  row <- match(path_label(table$term, table$target), paths$parameter)
  code <- ifelse(includes_zero(paths[row, ]), "unsupported", ifelse(paths$estimate[row] > 0, "positive", "negative"))
  three <- is_three_way(table)
  covered <- lengths(three_way_partners(table)) > 0
  size <- ifelse(three, nrow(THREE_WAY_LEVELS), length(SLOPE_LEVELS))
  slopes <- split(simple_slopes(fit), rep(seq_along(size), size))
  text <- paste(vapply(which(!three & !covered), function(k) {
    paste0(moderation_text(table[k, ], code[k], all(slopes[[k]] < 0)), group_text(fit, table[k, ]))
  }, ""), collapse = " ")
  c(unlist(lapply(which(three), function(k) judge_three_way(fit, bootstrap, table[k, ], code[k])), recursive = FALSE),
    if (any(!three & !covered)) judge_two_way(text))
}

judge_two_way <- function(text) {
  list(finding("info", say("Moderation and quadratic effects", "Moderasi dan quadratic effect"), paste(text, say(
    "When there is an interaction, main effects, indirect effects, and total effects hold only at the average of the other variable. Read the simple slopes instead.",
    "Bila ada interaksi, main effect, indirect effect, dan total effect hanya berlaku pada rata-rata variabel lainnya. Baca simple slope-nya."
  )), "slopes"))
}

three_way_slopes_text <- function(fit, row) {
  paste(number_text(three_way_slopes(fit, row)), say("at", "pada"), three_way_levels(row), collapse = "; ")
}

# Interaksi tiga arah (F-28): apakah moderasi W berubah menurut Z, keempat
# slope, selisih slope yang terbukti, dan kecukupan sampelnya.
judge_three_way <- function(fit, bootstrap, row, code) {
  names <- quote_each(c(row$predictor, row$moderator, row$target, row$second))
  differences <- difference_rows(bootstrap, fit, row)
  proven <- differences$parameter[differences$p_holm <= 1 - bootstrap$level]
  text <- if (code == "unsupported") {
    say("There is not enough evidence that the moderation of %1$s -> %3$s by %2$s changes with %4$s. This is not proof that it is the same at every level.",
        "Tidak cukup bukti bahwa moderasi %2$s atas %1$s -> %3$s berubah menurut %4$s. Ini bukan bukti bahwa besarnya sama di semua tingkat.",
        names[1], names[2], names[3], names[4])
  } else {
    say("The moderation of %1$s -> %3$s by %2$s depends on %4$s. The slope of %1$s is: %5$s.",
        "Moderasi %2$s atas %1$s -> %3$s bergantung pada %4$s. Slope %1$s: %5$s.", names[1], names[2], names[3], names[4], three_way_slopes_text(fit, row))
  }
  pairs <- if (code == "unsupported") NULL else if (length(proven)) {
    say("Slopes that differ after the Holm correction: %s.", "Slope yang berbeda setelah koreksi Holm: %s.", quote_list(proven))
  } else {
    say("No single pair of slopes differs significantly after the Holm correction.", "Tidak ada satu pasang slope pun yang berbeda signifikan setelah koreksi Holm.")
  }
  meaning <- say("With a three-way interaction, the paths and the two-way interactions among these constructs hold only at the average of the others.",
                 "Bila ada interaksi tiga arah, jalur dan interaksi dua arah di antara konstruk ini hanya berlaku pada rata-rata konstruk lainnya.")
  c(list(finding("info", say("Three-way interaction", "Interaksi tiga arah"), paste(c(text, actual_slopes_text(fit, row), pairs, meaning), collapse = " "), "slopes")),
    judge_three_way_sample(fit, row))
}

# Moderator bernilai dua tidak punya -1 SD dan +1 SD, jadi slope pada nilai yang ada disebutkan.
actual_slopes_text <- function(fit, row) {
  moderators <- c(row$moderator, row$second)
  found <- lapply(moderators, two_levels, fit = fit)
  binary <- !vapply(found, is.null, NA)
  if (!any(binary)) return(NULL)
  b <- three_way_coefficients(fit, row)
  value <- lapply(1:2, function(k) if (binary[k]) found[[k]] else c(-1, 1))
  level <- lapply(1:2, function(k) if (binary[k]) c(say("lower group", "kelompok rendah"), say("higher group", "kelompok tinggi")) else c("\u22121 SD", "+1 SD"))
  cell <- expand.grid(2:1, 2:1)[2:1]
  texts <- vapply(1:4, function(i) {
    at <- c(value[[1]][cell[i, 1]], value[[2]][cell[i, 2]])
    sprintf("%s %s, %s %s: %s", moderators[1], level[[1]][cell[i, 1]], moderators[2], level[[2]][cell[i, 2]],
            number_text(b[1] + b[2] * at[1] + b[3] * at[2] + b[4] * at[1] * at[2]))
  }, "")
  say("%s has only two values, so read these slopes instead of those at \u22121 SD and +1 SD: %s. The tests of slope differences still use \u22121 SD and +1 SD.",
      "%s hanya punya dua nilai, jadi bacalah slope ini sebagai ganti slope pada \u22121 SD dan +1 SD: %s. Uji selisih slope tetap memakai \u22121 SD dan +1 SD.",
      quote_list(moderators[binary]), paste(texts, collapse = "; "))
}

# f2 terkecil yang dapat ditemukan dengan sampel ini dibandingkan dengan interaksi
# yang sudah tergolong besar; banyaknya responden di keempat sudut ikut disebut.
judge_three_way_sample <- function(fit, row) {
  detectable <- THREE_WAY_POWER / max(1, fit$n - 8)
  scores <- construct_scores(fit)[, c(row$moderator, row$second)]
  # Konstruk bernilai dua tidak punya titik di dekat 1 SD; kelompoknya dikenali dari tandanya.
  away <- vapply(c(row$moderator, row$second), function(name) if (is.null(two_levels(fit, name))) THREE_WAY_NEAR else 0, 0)
  corners <- apply(THREE_WAY_LEVELS, 1, function(level) sum(scores[, 1] * level[1] > away[1] & scores[, 2] * level[2] > away[2]))
  empty <- three_way_levels(row)[corners < THREE_WAY_CORNER * fit$n]
  large <- F2_INTERACTION[["large"]]
  small <- detectable > large
  if (!small && !length(empty)) return(list())
  list(finding("warn", say("The sample may be too small for the three-way interaction", "Sampel mungkin terlalu kecil untuk interaksi tiga arah"), paste(c(
    if (small) say(paste("With %d respondents and 80%% power, only an f\u00b2 of about %s or larger is likely to be found,",
                         "while an interaction of %s already counts as large. An interaction that exists is easily missed."),
                   paste("Dengan %d responden dan power 80%%, hanya f\u00b2 sekitar %s atau lebih yang kemungkinan besar ditemukan,",
                         "padahal interaksi sebesar %s sudah tergolong besar. Interaksi yang sebenarnya ada mudah terlewat."),
                   as.integer(fit$n), number_text(detectable), number_text(large)),
    if (length(empty)) say("Few respondents are near %s, so the slopes there rest on extrapolation.",
                           "Hanya sedikit responden di sekitar %s, jadi slope di sana bersifat ekstrapolasi.", quote_list(empty))
  ), collapse = " "), "slopes"))
}

# Selisih slope satu interaksi, dengan p value Holm atas keenam pasangannya.
difference_rows <- function(bootstrap, fit, row) {
  table <- with_holm(bootstrap$tables$differences)
  table[table$parameter %in% slope_difference_labels(row), ]
}

with_holm <- function(table) {
  if (is.null(table[["p"]]) || !nrow(table)) return(table)
  family <- rep(seq_len(nrow(table) / ncol(SLOPE_PAIRS)), each = ncol(SLOPE_PAIRS))
  columns <- seq_len(match("p", names(table)))
  cbind(table[columns], p_holm = stats::ave(table$p, family, FUN = function(p) stats::p.adjust(p, "holm")), table[-columns])
}

# Moderator dengan dua nilai (misalnya 0/1): -1 SD dan +1 SD bukan kelompok yang
# ada, jadi slope kedua kelompoknya disebutkan.
group_text <- function(fit, row) {
  values <- if (!is_quadratic(row)) two_levels(fit, row$moderator)
  if (is.null(values)) return("")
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
  templates <- function(quadratic, three) {
    if (three) {
      c(unsupported = say("There was not enough evidence that %5$s changes the moderation of the relationship between %1$s and %3$s by %2$s %4$s.",
                          "Tidak ditemukan bukti yang cukup bahwa %5$s mengubah moderasi %2$s atas hubungan %1$s dengan %3$s %4$s."),
        positive = say("The three-way interaction of %1$s, %2$s, and %5$s on %3$s was positive %4$s.",
                       "Interaksi tiga arah %1$s, %2$s, dan %5$s terhadap %3$s bernilai positif %4$s."),
        negative = say("The three-way interaction of %1$s, %2$s, and %5$s on %3$s was negative %4$s.",
                       "Interaksi tiga arah %1$s, %2$s, dan %5$s terhadap %3$s bernilai negatif %4$s."))
    } else if (quadratic) {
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
  partners <- three_way_partners(table)
  sentences <- vapply(seq_along(row), function(k) {
    at <- if (length(partners[[k]])) say("at the average of %s ", "pada rata-rata %s ", paste(partners[[k]], collapse = say(" and ", " dan "))) else ""
    suppressWarnings(sprintf(templates(is_quadratic(table)[k], is_three_way(table)[k])[[codes[row[k]]]],
                             table$predictor[k], table$moderator[k], table$target[k], paste0(at, numbers[row[k]]), table$second[k]))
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
      ), slope_differences = list(
        title = say("Slope differences (three-way interaction)", "Selisih slope (interaksi tiga arah)"),
        note = say(
          "Difference between two slopes, first minus second. With bootstrapping, the Holm p value corrects for the six pairs; decide from theory which pairs matter.",
          paste("Selisih dua slope, yang pertama dikurangi yang kedua. Bila bootstrapping dipakai, p value Holm mengoreksi keenam pasangan;",
                "tentukan dari teori pasangan mana yang penting.")
        ),
        columns = append(utils::modifyList(parameter_columns(), list(estimate = column(say("Difference", "Selisih")))), list(p_holm = column("p value (Holm)", "p")), 5)
      ))
    },
    data = function(result) {
      list(slopes = parameter_table(result, "slopes"), slope_differences = with_holm(parameter_table(result, "differences")))
    },
    findings = function(result) c(judge_normal_error(result$fit), judge_corrected_prediction(result), if (result$sound) judge_moderation(result$fit, result$bootstrap)),
    needs = "scores"
  )
}
