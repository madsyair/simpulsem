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
  source <- if (is.null(model$lower)) unlist(model$indicators[model$exogenous]) else unlist(model$lower$indicators[model$lower$exogenous])
  # Skor komponen tidak teramati, jadi higher-order construct tidak diprediksi.
  observed <- !is_higher(model)
  target <- unlist(model$indicators[intersect(model$order, model$endogenous[observed[model$endogenous]])], use.names = FALSE)
  if (!length(target)) stop_user(say("There is no observed indicator to predict.", "Tidak ada indikator teramati yang dapat diprediksi."))
  squared <- absolute <- list(pls = 0, lm = 0, mean = 0)
  with_seed(seed, for (repetition in seq_len(repetitions)) {
    fold <- sample(rep_len(seq_len(folds), fit$n))
    for (k in seq_len(folds)) {
      predicted <- predict_fold(x[fold != k, , drop = FALSE], x[fold == k, , drop = FALSE],
                                fit, source, target)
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

predict_fold <- function(train, test, original, source, target) {
  model <- original$model
  fit <- refit(original, train, start = NULL)
  if (!fit$converged) {
    stop_user(say("PLSpredict stopped: the PLS algorithm did not converge in one of the folds.",
                  "PLSpredict berhenti: algoritma PLS tidak konvergen di salah satu fold."))
  }
  average <- colMeans(train, na.rm = TRUE)
  train <- impute_mean(train, average)
  test <- impute_mean(test, average)
  # Baris latih ikut diproyeksikan karena rerata hasil kali skor *prediksi*
  # berbeda dari rerata hasil kali skor teramati bila anggotanya endogen.
  scores <- project_scores(fit, rbind(train, test))
  training <- seq_len(nrow(train))
  for (name in intersect(model$order, model$endogenous)) {
    predictor <- names(which(model$inner[, name] > 0))
    scores[, name] <- scores[, predictor, drop = FALSE] %*% fit$paths[predictor, name] + interaction_part(fit, scores, name, training)
  }
  scores <- scores[-training, , drop = FALSE]
  standardized <- scores %*% t(fit$loadings)
  pls <- scale_columns(standardized, fit$scaling$sd) + rep(fit$scaling$mean, each = nrow(test))
  average <- matrix(average[target], nrow(test), length(target), byrow = TRUE)
  regression <- stats::lm.fit(cbind(1, train[, source, drop = FALSE]), train[, target, drop = FALSE])
  coefficients <- as.matrix(regression$coefficients)
  coefficients[is.na(coefficients)] <- 0
  list(pls = pls[, target, drop = FALSE],
       lm = cbind(1, test[, source, drop = FALSE]) %*% coefficients,
       mean = average)
}

# Konstruk yang indikatornya adalah skor komponen.
is_higher <- function(model) vapply(model$indicators, function(items) any(items %in% model$measured$parts), NA)

# Skor konstruk untuk responden baru, dengan bobot dan skala data latih.
project_scores <- function(fit, x) {
  if (!is.null(fit$lower)) x <- cbind(x, project_scores(fit$lower, x))
  x <- x[, fit$model$item, drop = FALSE]
  scale_columns(x - rep(fit$scaling$mean, each = nrow(x)), 1 / fit$scaling$sd) %*% fit$weights
}

# Bagian prediksi dari istilah interaksi, dipusatkan pada rerata data latih.
interaction_part <- function(fit, scores, target, training) {
  table <- fit$model$interactions
  part <- 0
  for (k in which(table$target == target)) {
    product <- scores[, table$predictor[k]] * scores[, table$moderator[k]]
    part <- part + (product - mean(product[training])) * fit$paths[table$term[k], target]
  }
  part
}
