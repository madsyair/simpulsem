# Jawaban singkat untuk setiap jalur. Bila pengukuran bermasalah berat,
# jawaban ditahan.
path_answers <- function(fit, bootstrap, findings) {
  blocked <- any(vapply(findings, function(f) f$status == "bad", NA))
  index <- fit$model$index
  estimate <- fit$paths[index$edges]
  code <- if (blocked) {
    "hold"
  } else if (is.null(bootstrap)) {
    "untested"
  } else {
    ifelse(includes_zero(bootstrap$tables$paths), "unsupported", ifelse(estimate > 0, "positive", "negative"))
  }
  texts <- c(
    hold = say("No conclusion yet", "Belum dapat disimpulkan"), untested = say("Not tested yet", "Belum diuji"),
    unsupported = say("Not significant", "Tidak signifikan"),
    positive = say("Significant, positive", "Signifikan, positif"), negative = say("Significant, negative", "Signifikan, negatif")
  )
  table <- data.frame(path = index$labels$paths, estimate = estimate, code = code, verdict = unname(texts[code]))
  if (!is.null(bootstrap)) table <- cbind(table, bootstrap$tables$paths[c("lower", "upper")])
  table
}

# Contoh kalimat untuk laporan penelitian, hanya bila hasilnya layak dibaca.
example_sentences <- function(fit, bootstrap, answers) {
  if (is.null(bootstrap) || any(answers$code == "hold")) return(character(0))
  names <- fit$model$nodes
  edges <- fit$model$index$edges
  numbers <- say("(\u03b2 = %s, %s CI [%s, %s], f\u00b2 = %s)", "(\u03b2 = %s; %s CI [%s; %s]; f\u00b2 = %s)",
                 number_text(answers$estimate), percent_text(bootstrap$level),
                 number_text(answers$lower), number_text(answers$upper), number_text(fit$f2[edges]))
  relation <- c(
    unsupported = say("There was not enough evidence that %s is related to %s%s %s.",
                      "Tidak ditemukan bukti yang cukup bahwa %s berhubungan dengan %s%s %s."),
    positive = say("%s was positively related to %s%s %s.", "%s berhubungan positif dengan %s%s %s."),
    negative = say("%s was negatively related to %s%s %s.", "%s berhubungan negatif dengan %s%s %s.")
  )[answers$code]
  condition <- vapply(seq_len(nrow(edges)), function(k) {
    others <- conditioned_on(fit$model, names[edges[k, 1]], names[edges[k, 2]])
    if (length(others)) say(" at the average level of %s", " pada rata-rata %s", paste(quote_each(others), collapse = say(" and ", " dan "))) else ""
  }, "")
  sentences <- sprintf(relation, names[edges[, 1]], names[edges[, 2]], condition, numbers)
  names(sentences) <- path_label(names[edges[, 1]], names[edges[, 2]])
  interactions <- interaction_sentences(fit$model, answers$code, numbers)
  sentences[names(interactions)] <- interactions
  unname(sentences)
}
