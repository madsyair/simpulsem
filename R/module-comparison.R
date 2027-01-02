# Modul perbandingan model: menyajikan dan menilai hasil rival_summary() (F-24, F-26).
comparison_tables <- function() {
  text <- function(label) column(label, "text")
  list(
    bic = list(
      title = say("Model comparison (BIC)", "Perbandingan model (BIC)"),
      note = say(
        paste("BIC weighs how well a construct is explained against the number of predictors; lower is better. Only the difference between models",
              "has a meaning, not the value itself. The weight is the relative support for each model among those listed here,",
              "not the probability that it is true. BIC judges one construct at a time: a path added elsewhere in the model hardly changes it.",
              "Only target constructs with the same name and indicators in both models are listed."),
        paste("BIC menilai seberapa baik sebuah konstruk dijelaskan, lalu memberi penalti untuk setiap prediktor; makin kecil makin baik. Yang berarti hanya selisih",
              "antarmodel, bukan nilainya sendiri. Weight adalah dukungan relatif bagi setiap model di antara model di tabel ini, bukan peluang model itu benar.",
              "BIC menilai satu konstruk saja: jalur yang ditambahkan di bagian lain model hampir tidak mengubahnya.",
              "Hanya konstruk tujuan yang nama dan indikatornya sama di kedua model yang dicantumkan.")
      ),
      columns = list(construct = text(say("Target construct", "Konstruk tujuan")), model = text("Model"), predictors = column(say("Predictors", "Prediktor"), "count"),
                     r2_adjusted = column("Adjusted R\u00b2"), bic = column("BIC"), delta = column(say("Difference from the lowest", "Selisih dari yang terkecil")),
                     weight = column("Akaike weight (%)", "percent"))
    ),
    rivals = list(
      title = say("Model comparison (CVPAT)", "Perbandingan model (CVPAT)"),
      note = say(
        paste("Average squared prediction error per respondent (loss) of your current model and of each other model, with the same folds and a paired t test.",
              "A negative difference means the current model predicts better. Predicting from exogenous constructs tests the whole model, as PLSpredict does;",
              "predicting from direct predictors also uses the observed answers of the mediators."),
        paste("Rata-rata kuadrat error prediksi per responden (loss) dari model sekarang dan setiap model lain, dengan fold yang sama dan uji t berpasangan.",
              "Selisih negatif berarti model sekarang memprediksi lebih baik. Prediksi dari konstruk eksogen menguji seluruh model, seperti PLSpredict;",
              "prediksi dari prediktor langsung juga memakai jawaban mediator yang teramati.")
      ),
      columns = list(rival = text(say("Compared with", "Dibandingkan dengan")), from = text(say("Predicted from", "Diprediksi dari")),
                     construct = text(say("Target construct", "Konstruk tujuan")),
                     loss_first = column(say("Loss, current model", "Loss model sekarang")), loss_second = column(say("Loss, other model", "Loss model lain")),
                     difference = column(say("Difference", "Selisih")), t = column("t value"), p = column("p value", "p"))
    )
  )
}

current_model_name <- function(name) if (nzchar(name)) name else say("Current model", "Model sekarang")

comparison_data <- function(result) {
  rivals <- result$rivals
  if (is.null(rivals)) return(list())
  bic <- rivals$bic
  if (!is.null(bic)) {
    bic$model[!nzchar(bic$model)] <- current_model_name("")
    bic$weight <- 100 * bic$weight
  }
  cvpat <- rivals$cvpat
  if (!is.null(cvpat)) {
    cvpat$construct[is.na(cvpat$construct)] <- say("All", "Semua")
    cvpat$from <- ifelse(cvpat$from == "direct", say("Direct predictors", "Prediktor langsung"), say("Exogenous constructs", "Konstruk eksogen"))
  }
  list(bic = bic, rivals = cvpat)
}

judge_bic <- function(table) {
  if (is.null(table)) return(list())
  # Konstruk yang BIC-nya tidak terhitung di salah satu model tidak dapat dinilai.
  table <- table[!table$construct %in% table$construct[is.na(table$bic)], ]
  if (!nrow(table)) return(list())
  lines <- vapply(split(table, factor(table$construct, unique(table$construct))), function(rows) {
    best <- rows[which.min(rows$bic), ]
    close <- rows$model[rows$delta < BIC_CLOSE & rows$model != best$model]
    if (length(close)) {
      say("%s: no clear winner, because %s and %s differ by less than %d", "%s: tidak ada yang jelas unggul, karena %s dan %s berselisih kurang dari %d",
          quote_each(best$construct), quote_each(best$model), quote_list(close), as.integer(BIC_CLOSE))
    } else {
      say("%s: %s has the lowest BIC, %s lower than the next model", "%s: %s punya BIC terkecil, %s lebih kecil daripada model berikutnya",
          quote_each(best$construct), quote_each(best$model), number_text(sort(rows$delta)[2], 1))
    }
  }, "")
  list(finding("info", say("Which model fits with the fewest predictors (BIC)", "Model yang cocok dengan prediktor paling hemat (BIC)"), say(
    "%s. Choose between models with theory first. When models are about equally good, the simpler one is usually preferred.",
    "%s. Pilih model terutama berdasarkan teori. Bila beberapa model hampir sama baiknya, yang lebih sederhana biasanya lebih disukai.",
    paste(lines, collapse = "; ")
  ), "bic"))
}

# 0 bila tidak signifikan, -1 bila model sekarang lebih baik, 1 bila pembandingnya.
cvpat_winner <- function(row) if (is.na(row$p) || row$p >= CVPAT_ALPHA) 0 else sign(row$difference)

cvpat_sentence <- function(row, name) {
  if (is.na(row$p)) return(say("its predictions are the same as those of %s", "prediksinya sama dengan prediksi %s", name))
  switch(as.character(cvpat_winner(row)),
    "0" = say("the difference from %s is not significant (%s)", "perbedaannya dengan %s tidak signifikan (%s)", name, p_equation(row$p)),
    "-1" = say("the current model predicts significantly better than %s (%s)", "model sekarang memprediksi secara signifikan lebih baik daripada %s (%s)",
               name, p_equation(row$p)),
    say("%s predicts significantly better than the current model (%s)", "%s memprediksi secara signifikan lebih baik daripada model sekarang (%s)",
        name, p_equation(row$p))
  )
}

judge_rivals <- function(rivals) {
  table <- rivals$cvpat
  if (is.null(table)) return(list())
  lines <- vapply(split(table, factor(table$rival, unique(table$rival))), function(rows) {
    name <- quote_each(rows$rival[1])
    overall <- lapply(split(rows, rows$from), function(part) part[nrow(part), ]) # baris keseluruhan ada di akhir
    main <- cvpat_sentence(overall$exogenous, name)
    if (is.null(overall$direct)) return(paste0(main, "."))
    if (is.na(overall$direct$p) && is.na(overall$exogenous$p)) return(paste0(main, "."))
    if (cvpat_winner(overall$direct) == cvpat_winner(overall$exogenous)) {
      return(say("%s. Predicting from direct predictors leads to the same conclusion (%s).", "%s. Prediksi dari prediktor langsung memberi kesimpulan yang sama (%s).",
                 main, p_equation(overall$direct$p)))
    }
    say(paste("predicting from exogenous constructs, %s; but predicting from direct predictors, %s.",
              "Report both, because the conclusion depends on how the mediators are used."),
        paste("bila diprediksi dari konstruk eksogen, %s; tetapi bila diprediksi dari prediktor langsung, %s.",
              "Laporkan keduanya, karena kesimpulannya bergantung pada cara mediator dipakai."),
        main, cvpat_sentence(overall$direct, name))
  }, "")
  substr(lines, 1, 1) <- toupper(substr(lines, 1, 1))
  caution <- say("A difference that is not significant does not prove that the models predict equally well.",
                 "Perbedaan yang tidak signifikan bukan bukti bahwa kedua model sama baiknya.")
  list(finding("info", say("Which model predicts new respondents better (CVPAT)", "Model yang lebih baik memprediksi responden baru (CVPAT)"),
               paste(c(lines, if (!all(is.na(table$p))) caution), collapse = " "), "rivals"))
}

judge_comparison <- function(result) {
  rivals <- result$rivals
  if (is.null(rivals)) return(list())
  refused <- rivals$refused
  c(
    judge_bic(comparison_data(result)$bic), judge_rivals(rivals),
    if (length(refused)) list(finding("warn", say("Models that could not be compared", "Model yang tidak dapat dibandingkan"),
                                      paste(sprintf("%s: %s", quote_each(names(refused)), vapply(refused, function(x) x[[current_language()]], "")), collapse = " "))),
    if (length(rivals$renamed)) judge_renamed(rivals$renamed),
    if (length(rivals$untested)) list(finding("info", say("Prediction was not compared for some models", "Prediksi sebagian model tidak dibandingkan"), say(
      paste("CVPAT needs models that predict exactly the same indicators, and a solution in every fold. That is not the case for %s.",
            "This happens, for example, when a construct is a target in only one of the models."),
      paste("CVPAT memerlukan model yang memprediksi indikator yang sama persis, dan solusi di setiap fold. Syarat itu tidak terpenuhi pada %s.",
            "Ini terjadi, misalnya, bila suatu konstruk menjadi tujuan hanya di salah satu model."), quote_list(rivals$untested)
    ))),
    if (rivals$corrected) list(finding("info", say("No BIC for PLSc", "BIC tidak tersedia untuk PLSc"), say(
      "BIC needs errors that come from construct scores, and PLSc corrects the correlations instead. Choose PLS-SEM to compare models with BIC.",
      "BIC memerlukan error yang berasal dari skor konstruk, sedangkan PLSc mengoreksi korelasinya. Pilih PLS-SEM untuk membandingkan model dengan BIC."
    )))
  )
}

judge_renamed <- function(names) {
  list(finding("info", say("BIC was not compared for some models", "BIC sebagian model tidak dibandingkan"), say(
    "%s: no target construct has the same name as in the current model, so only the predictions were compared. Use the same names to compare BIC too.",
    "%s: tidak ada konstruk tujuan yang namanya sama dengan di model sekarang, jadi hanya prediksinya yang dibandingkan. Samakan namanya untuk membandingkan BIC.",
    quote_list(names)
  )))
}

comparison_module <- function() {
  module("comparison", stage = "models", tables = comparison_tables, data = comparison_data, findings = judge_comparison, needs = c("scores", "refit"))
}
