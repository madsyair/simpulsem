# Modul prediksi: menyajikan hasil predict_pls().

# Aturan Shmueli dkk. (2019), dinilai per konstruk endogen.
predictive_power <- function(rows) {
  if (all(rows$q2_predict <= 0)) return(say("none", "tidak ada"))
  better <- mean(rows$q2_predict > 0 & rows$rmse_pls < rows$rmse_lm)
  if (better == 1) return(say("high", "tinggi"))
  if (better >= 0.5) return(say("medium", "sedang"))
  if (better > 0) say("low", "rendah") else say("weaker than linear regression", "lebih lemah daripada regresi linear")
}

judge_prediction <- function(fit, prediction) {
  skipped <- fit$model$endogenous[is_higher(fit$model)[fit$model$endogenous]]
  omitted <- if (length(skipped)) {
    say("Higher-order constructs have no observed indicators of their own, so these are not assessed: %s.",
        "Higher-order construct tidak punya indikator teramati sendiri, jadi ini tidak dinilai: %s.", quote_list(skipped))
  }
  if (is.null(prediction) && length(skipped) == length(fit$model$endogenous)) {
    return(list(finding("info", say("PLSpredict is not available", "PLSpredict tidak tersedia"), omitted)))
  }
  if (is.null(prediction)) {
    return(list(finding("info", say("PLSpredict is not available", "PLSpredict tidak tersedia"), say(
      "Prediction was not run, or it failed in one of the folds, which happens with small samples.",
      "Prediksi tidak dijalankan, atau gagal di salah satu fold, yang dapat terjadi pada sampel kecil."
    ))))
  }
  blocks <- split(prediction, factor(prediction$construct, unique(prediction$construct)))
  none <- vapply(blocks, function(rows) all(rows$q2_predict <= 0), NA)
  verdicts <- vapply(blocks, predictive_power, "")
  ranges <- vapply(blocks, function(rows) {
    paste(unique(number_text(range(rows$q2_predict), 2)), collapse = say(" to ", " sampai "))
  }, "")
  list(finding(if (all(none)) "warn" else "info", "Predictive power (PLSpredict)", paste(c(say(
    "%s. The rating uses RMSE and counts only indicators with Q\u00b2predict above zero.",
    "%s. Penilaian memakai RMSE dan hanya menghitung indikator dengan Q\u00b2predict di atas nol.",
    paste0("\"", names(verdicts), "\": ", verdicts, " (Q\u00b2predict ", ranges, ")", collapse = "; ")
  ), omitted), collapse = " "), "prediction"))
}

cvpat_data <- function(prediction) {
  table <- attr(prediction, "cvpat")
  if (is.null(table)) return(NULL)
  table$benchmark <- ifelse(table$benchmark == "mean", say("Indicator average (IA)", "Rata-rata indikator (IA)"), say("Linear model (LM)", "Regresi linear (LM)"))
  table$construct[is.na(table$construct)] <- say("All", "Semua")
  table
}

judge_cvpat <- function(prediction) {
  table <- attr(prediction, "cvpat")
  if (is.null(table)) return(list())
  # Baris keseluruhan ada di akhir setiap pembanding.
  overall <- function(name) utils::tail(table[table$benchmark == name, ], 1)
  verdict <- function(row) if (is.na(row$p) || row$p >= CVPAT_ALPHA) "same" else if (row$difference < 0) "better" else "worse"
  mean <- verdict(overall("mean"))
  lm <- verdict(overall("lm"))
  text <- c(
    switch(mean,
      better = say("The model predicts significantly better than simply using the average answer, so it has predictive value.",
                   "Model memprediksi secara signifikan lebih baik daripada sekadar memakai rata-rata jawaban, jadi model ini punya nilai prediktif."),
      same = say("The model does not predict significantly better than simply using the average answer.",
                 "Model tidak memprediksi secara signifikan lebih baik daripada sekadar memakai rata-rata jawaban."),
      worse = say("The model predicts significantly worse than simply using the average answer.",
                  "Model memprediksi secara signifikan lebih buruk daripada sekadar memakai rata-rata jawaban.")
    ),
    switch(lm,
      better = if (mean == "better") {
        say("It also predicts significantly better than linear regression on the indicators, which is a demanding benchmark.",
            "Model juga memprediksi secara signifikan lebih baik daripada regresi linear atas indikatornya, pembanding yang sulit dikalahkan.")
      } else {
        say("Linear regression on the indicators does even worse, which often happens when the sample is small for the number of indicators.",
            "Regresi linear atas indikatornya lebih buruk lagi, yang sering terjadi bila sampelnya kecil untuk banyaknya indikator.")
      },
      same = say("Compared with linear regression on the indicators, the difference is not significant.",
                 "Dibandingkan dengan regresi linear atas indikatornya, perbedaannya tidak signifikan."),
      worse = say("Linear regression on the indicators predicts significantly better, so the paths leave out part of the information.",
                  "Regresi linear atas indikatornya memprediksi secara signifikan lebih baik, jadi ada informasi yang tidak tertampung oleh jalur model.")
    )
  )
  list(finding(if (mean == "better") "info" else "warn", "Predictive ability test (CVPAT)", paste(text, collapse = " "), "cvpat"))
}

prediction_module <- function() {
  module(
    "prediction", stage = "structural",
    tables = function() {
      construct <- construct_column()
      indicator <- indicator_column()
      list(
        prediction = list(
          title = "PLSpredict",
          note = say("Error when predicting respondents who were not used to build the model. LM is the linear regression benchmark.",
                     "Error saat memprediksi responden yang tidak dipakai membangun model. LM adalah regresi linear sebagai pembanding (benchmark)."),
          columns = list(
            indicator = indicator, construct = construct, q2_predict = column("Q\u00b2predict"), rmse_pls = column("RMSE PLS"),
            rmse_lm = column("RMSE LM"), mae_pls = column("MAE PLS"), mae_lm = column("MAE LM")
          )
        ),
        cvpat = list(
          title = "Cross-validated predictive ability test (CVPAT)",
          note = say(
            paste(
              "Average squared prediction error per respondent (loss), tested with a paired t test. A negative difference means your model predicts better",
              "than the benchmark. Indicators are standardized first, so each counts equally."
            ),
            paste(
              "Rata-rata kuadrat error prediksi per responden (loss), diuji dengan uji t berpasangan. Selisih negatif berarti model Anda",
              "memprediksi lebih baik daripada pembandingnya. Indikator dibakukan dahulu, jadi bobotnya sama."
            )
          ),
          columns = list(
            benchmark = column(say("Benchmark", "Pembanding"), "text"), construct = construct, loss = column("Loss PLS"),
            other = column(say("Benchmark loss", "Loss pembanding")),
            difference = column(say("Difference", "Selisih")), t = column("t value"), p = column("p value", "p")
          )
        )
      )
    },
    data = function(result) list(prediction = result$prediction, cvpat = cvpat_data(result$prediction)),
    findings = function(result) c(judge_prediction(result$fit, result$prediction), judge_cvpat(result$prediction)),
    needs = c("scores", "refit")
  )
}
