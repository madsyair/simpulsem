#' Daya prediksi di luar sampel (PLSpredict)
#'
#' Data dibagi menjadi beberapa lipatan. Indikator konstruk endogen diprediksi
#' hanya dari indikator konstruk eksogen, lalu dibandingkan dengan regresi
#' linear (LM) dan rerata data latih. Nilai kosong diganti dengan rerata data
#' latih, dan sel uji yang kosong tidak ikut dinilai.
#'
#' @param fit Hasil [estimate_pls()].
#' @param folds Banyaknya lipatan.
#' @param repetitions Banyaknya pengulangan pembagian lipatan.
#' @param seed Benih acak.
#' @return `data.frame` dengan `q2_predict`, RMSE, dan MAE per indikator.
#' @references Shmueli, G., dkk. (2019). Predictive model assessment in
#'   PLS-SEM. *European Journal of Marketing*, 53(11), 2322-2347.
#' @examples
#' contoh <- example_survey(100)
#' predict_pls(estimate_pls(contoh$data, contoh$model), folds = 5, repetitions = 1)
#' @export
predict_pls <- function(fit, folds = 10, repetitions = 10, seed = 123) {
  check_number(folds, say("The number of folds", "Jumlah fold"), 2, min(fit$n, 50), whole = TRUE)
  check_number(repetitions, say("The number of repetitions", "Jumlah pengulangan"), 1, 50, whole = TRUE)
  model <- fit$model
  x <- fit$raw
  source <- unlist(model$indicators[model$exogenous])
  target <- unlist(model$indicators[intersect(model$order, model$endogenous)], use.names = FALSE)
  squared <- absolute <- list(pls = 0, lm = 0, mean = 0)
  with_seed(seed, for (repetition in seq_len(repetitions)) {
    fold <- sample(rep_len(seq_len(folds), fit$n))
    for (k in seq_len(folds)) {
      predicted <- predict_fold(x[fold != k, , drop = FALSE], x[fold == k, , drop = FALSE],
                                model, fit$settings, source, target)
      for (method in names(squared)) {
        error <- x[fold == k, target, drop = FALSE] - predicted[[method]]
        error[is.na(error)] <- 0
        squared[[method]] <- squared[[method]] + colSums(error^2)
        absolute[[method]] <- absolute[[method]] + colSums(abs(error))
      }
    }
  })
  size <- colSums(!is.na(x[, target, drop = FALSE])) * repetitions
  data.frame(
    indicator = target,
    construct = rep(names(model$indicators), lengths(model$indicators))[match(target, model$item)],
    q2_predict = unname(1 - squared$pls / squared$mean),
    rmse_pls = unname(sqrt(squared$pls / size)), rmse_lm = unname(sqrt(squared$lm / size)),
    mae_pls = unname(absolute$pls / size), mae_lm = unname(absolute$lm / size)
  )
}

predict_fold <- function(train, test, model, settings, source, target) {
  fit <- fit_matrix(train, model, settings)
  train <- impute_mean(train, fit$scaling$mean)
  test <- impute_mean(test, fit$scaling$mean)
  z <- scale_columns(test - rep(fit$scaling$mean, each = nrow(test)), 1 / fit$scaling$sd)
  scores <- z %*% fit$weights
  for (name in intersect(model$order, model$endogenous)) {
    predictor <- names(which(model$inner[, name] > 0))
    scores[, name] <- scores[, predictor, drop = FALSE] %*% fit$paths[predictor, name]
  }
  standardized <- scores %*% t(fit$loadings)
  pls <- scale_columns(standardized, fit$scaling$sd) + rep(fit$scaling$mean, each = nrow(test))
  average <- matrix(fit$scaling$mean[target], nrow(test), length(target), byrow = TRUE)
  regression <- stats::lm.fit(cbind(1, train[, source, drop = FALSE]), train[, target, drop = FALSE])
  coefficients <- as.matrix(regression$coefficients)
  coefficients[is.na(coefficients)] <- 0
  list(pls = pls[, target, drop = FALSE],
       lm = cbind(1, test[, source, drop = FALSE]) %*% coefficients,
       mean = average)
}
