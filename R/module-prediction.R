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
        )
      )
    },
    data = function(result) list(prediction = result$prediction),
    findings = function(result) judge_prediction(result$fit, result$prediction),
    needs = c("scores", "refit")
  )
}
