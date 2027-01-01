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
  target <- prediction_targets(model)
  if (!length(target)) stop_user(say("There is no observed indicator to predict.", "Tidak ada indikator teramati yang dapat diprediksi."))
  squared <- absolute <- list(pls = 0, direct = 0, lm = 0, mean = 0)
  losses <- lapply(squared, function(x) matrix(0, fit$n, length(target), dimnames = list(NULL, target)))
  for (fold in fold_plan(fit$n, folds, repetitions, seed)) {
    for (k in seq_len(folds)) {
      errors <- fold_errors(fit, fold, k)
      for (method in names(squared)) {
        error <- errors[[method]]
        squared[[method]] <- squared[[method]] + colSums(error^2)
        absolute[[method]] <- absolute[[method]] + colSums(abs(error))
        losses[[method]][fold == k, ] <- losses[[method]][fold == k, , drop = FALSE] + error^2
      }
    }
  }
  size <- colSums(!is.na(x[, target, drop = FALSE])) * repetitions
  owner <- rep(names(model$indicators), lengths(model$indicators))[match(target, model$item)]
  result <- data.frame(
    indicator = target, construct = owner,
    q2_predict = unname(1 - squared$pls / squared$mean),
    rmse_pls = unname(sqrt(squared$pls / size)), rmse_lm = unname(sqrt(squared$lm / size)),
    mae_pls = unname(absolute$pls / size), mae_lm = unname(absolute$lm / size)
  )
  losses <- lapply(losses, standard_loss, x[, target, drop = FALSE], repetitions)
  structure(result, losses = losses, cvpat = cvpat_benchmarks(losses, owner))
}

# Indikator yang diprediksi. Skor komponen tidak teramati, jadi higher-order
# construct tidak diprediksi.
prediction_targets <- function(model) {
  observed <- !is_higher(model)
  unlist(model$indicators[intersect(model$order, model$endogenous[observed[model$endogenous]])], use.names = FALSE)
}

# Pembagian fold setiap ulangan; sama untuk semua model dengan n yang sama.
fold_plan <- function(n, folds, repetitions, seed) {
  with_seed(seed, lapply(seq_len(repetitions), function(repetition) sample(rep_len(seq_len(folds), n))))
}

# Galat responden di fold `parts` (bawaan: semua fold) untuk PLS, LM, dan rerata.
# `pls` memprediksi dari konstruk eksogen (earliest antecedents, EA), `direct`
# dari skor teramati prediktor langsungnya (direct antecedents, DA).
fold_errors <- function(fit, fold, parts = sort(unique(fold))) {
  model <- fit$model
  x <- fit$raw
  source <- if (is.null(model$lower)) unlist(model$indicators[model$exogenous]) else unlist(model$lower$indicators[model$lower$exogenous])
  target <- prediction_targets(model)
  rows <- which(fold %in% parts)
  errors <- lapply(list(pls = 0, direct = 0, lm = 0, mean = 0), function(none) matrix(0, length(rows), length(target), dimnames = list(NULL, target)))
  for (k in parts) {
    predicted <- predict_fold(x[fold != k, , drop = FALSE], x[fold == k, , drop = FALSE], fit, source, target)
    for (method in names(errors)) {
      error <- x[fold == k, target, drop = FALSE] - predicted[[method]]
      error[is.na(error)] <- 0
      errors[[method]][fold[rows] == k, ] <- error
    }
  }
  errors
}

# Dibakukan seperti di kode penulis CVPAT, supaya indikator berskala lebar tidak mendominasi.
standard_loss <- function(loss, answers, repetitions) {
  loss[is.na(answers)] <- NA
  scale_columns(loss, 1 / (apply(answers, 2, stats::var, na.rm = TRUE) * repetitions))
}

# Cross-validated predictive ability test (CVPAT, F-24): uji t berpasangan atas
# rata-rata kuadrat galat setiap responden.
loss_test <- function(own, other) {
  difference <- own - other
  difference <- difference[!is.na(difference)]
  n <- length(difference)
  spread <- stats::sd(difference)
  t <- if (n > 1 && spread > 1e-12) mean(difference) / (spread / sqrt(n)) else NA_real_
  data.frame(loss = mean(own, na.rm = TRUE), other = mean(other, na.rm = TRUE), difference = mean(difference), t = t, p = 2 * stats::pt(-abs(t), n - 1))
}

respondent_loss <- function(loss, columns) rowMeans(loss[, columns, drop = FALSE], na.rm = TRUE)

# Baris terakhir setiap pembanding (`construct` NA) memakai semua indikator.
cvpat_rows <- function(own, other, owner) {
  sets <- c(lapply(unique(owner), function(name) owner == name), if (length(unique(owner)) > 1) list(rep(TRUE, length(owner))))
  rows <- do.call(rbind, lapply(sets, function(columns) loss_test(respondent_loss(own, columns), respondent_loss(other, columns))))
  cbind(construct = c(unique(owner), if (length(unique(owner)) > 1) NA), rows)
}

cvpat_benchmarks <- function(losses, owner) {
  rbind(cbind(benchmark = "mean", cvpat_rows(losses$pls, losses$mean, owner)), cbind(benchmark = "lm", cvpat_rows(losses$pls, losses$lm, owner)))
}

#' Membandingkan daya prediksi dua model (CVPAT)
#'
#' Kedua model memprediksi responden yang sama dengan pembagian fold yang sama,
#' lalu rata-rata kuadrat galatnya diuji. Selisih negatif berarti model pertama
#' memprediksi lebih baik.
#'
#' @param first,second Hasil [estimate_pls()] dari data yang sama, dengan
#'   indikator endogen yang sama.
#' @param folds,repetitions,seed Seperti pada [predict_pls()].
#' @param from `"exogenous"` memprediksi hanya dari indikator konstruk eksogen
#'   (earliest antecedents), seperti PLSpredict; `"direct"` dari skor prediktor
#'   langsung setiap konstruk (direct antecedents), seperti kode penulis CVPAT.
#' @return `data.frame`: galat kedua model, selisihnya, nilai t, dan nilai p per
#'   konstruk. Baris dengan `construct` kosong memakai semua indikator.
#' @references Liengaard, B. D., dkk. (2021). Prediction: coveted, yet
#'   forsaken? *Decision Sciences*, 52(2), 362-392.
#' @examples
#' contoh <- example_survey(100)
#' penuh <- estimate_pls(contoh$data, contoh$model)
#' compare_predictions(penuh, penuh, folds = 5, repetitions = 1)
#' @export
compare_predictions <- function(first, second, folds = 10, repetitions = 10, seed = 123, from = "exogenous") {
  method <- c(exogenous = "pls", direct = "direct")[match.arg(from, c("exogenous", "direct"))]
  one <- predict_pls(first, folds, repetitions, seed)
  two <- predict_pls(second, folds, repetitions, seed)
  same <- first$n == second$n && setequal(one$indicator, two$indicator) &&
    identical(first$raw[, one$indicator, drop = FALSE], second$raw[, one$indicator, drop = FALSE])
  if (!same) {
    stop_user(say("Both models must predict the same indicators for the same respondents.",
                  "Kedua model harus memprediksi indikator yang sama untuk responden yang sama."))
  }
  result <- cvpat_rows(attr(one, "losses")[[method]], attr(two, "losses")[[method]][, one$indicator, drop = FALSE], one$construct)
  names(result)[2:3] <- c("loss_first", "loss_second")
  result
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
  observed <- scores <- direct <- project_scores(fit, rbind(train, test))
  training <- seq_len(nrow(train))
  for (name in intersect(model$order, model$endogenous)) {
    predictor <- names(which(model$inner[, name] > 0))
    scores[, name] <- scores[, predictor, drop = FALSE] %*% fit$paths[predictor, name] + interaction_part(fit, scores, name, training)
    direct[, name] <- observed[, predictor, drop = FALSE] %*% fit$paths[predictor, name] + interaction_part(fit, observed, name, training)
  }
  answers <- function(scores) {
    standardized <- scores[-training, , drop = FALSE] %*% t(fit$loadings)
    (scale_columns(standardized, fit$scaling$sd) + rep(fit$scaling$mean, each = nrow(test)))[, target, drop = FALSE]
  }
  average <- matrix(average[target], nrow(test), length(target), byrow = TRUE)
  regression <- stats::lm.fit(cbind(1, train[, source, drop = FALSE]), train[, target, drop = FALSE])
  coefficients <- as.matrix(regression$coefficients)
  coefficients[is.na(coefficients)] <- 0
  list(pls = answers(scores), direct = answers(direct),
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
