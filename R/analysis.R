#' Menjalankan seluruh analisis
#'
#' Langkahnya sama persis dengan aplikasi grafis, sehingga hasil di layar
#' dapat diulang dari R.
#'
#' @param data `data.frame` indikator.
#' @param model Hasil [pls_model()].
#' @param settings Daftar pengaturan: `scheme`, `consistent`, `missing`,
#'   `bootstrap` (0 bila tidak dijalankan), `level`, dan `seed`.
#' @param cores Banyaknya inti prosesor untuk bootstrap.
#' @return `list` berisi `tables`, `statuses` (tanda per sel), `findings`, `answers`, `sentences`,
#'   `settings`, dan `sample`.
#' @examples
#' contoh <- example_survey(100)
#' hasil <- run_analysis(contoh$data, contoh$model, list(bootstrap = 100))
#' hasil$tables$r2
#' @export
run_analysis <- function(data, model, settings = list(), cores = 1) {
  settings <- complete_settings(settings)
  fit <- estimate_pls(data, model, settings$scheme, settings$consistent, settings$missing)
  usable <- is_usable(fit)
  bootstrap <- if (usable && settings$bootstrap > 0) {
    try_user(bootstrap_pls(fit, settings$bootstrap, settings$level, settings$seed, cores))
  }
  analysis_result(fit, settings, bootstrap)
}

is_usable <- function(fit) fit$converged && !length(inadmissible_reasons(fit))

# NULL bila gagal karena data atau modelnya; galat program tetap terlihat.
try_user <- function(result) tryCatch(result, simpulsem_user_error = function(e) NULL)

# Fold kecil pada PLSc dapat gagal; hasil lain tetap berguna tanpa PLSpredict.
try_prediction <- function(fit, seed) {
  if (!is_usable(fit)) return(NULL)
  try_user(predict_pls(fit, folds = min(10, fit$n), seed = seed))
}

# Menyusun hasil dari estimasi dan bootstrap yang sudah selesai.
analysis_result <- function(fit, settings, bootstrap = NULL, prediction = try_prediction(fit, settings$seed)) {
  findings <- interpret_pls(fit, bootstrap, prediction, settings$level)
  if (is.null(bootstrap) && settings$bootstrap > 0 && is_usable(fit)) {
    findings <- append(findings, in_stage("solution", list(failed_bootstrap())), 1)
  }
  answers <- path_answers(fit, bootstrap, findings)
  list(
    settings = settings, sample = fit$sample, version = ENGINE_VERSION, findings = findings,
    answers = answers, sentences = example_sentences(fit, bootstrap, answers),
    early = settings$bootstrap > 0 && settings$bootstrap < RECOMMENDED_SAMPLES,
    tables = result_tables(fit, bootstrap, prediction), statuses = cell_statuses(fit, bootstrap)
  )
}

ENGINE_VERSION <- "0.2.0"

DEFAULT_SETTINGS <- list(scheme = "path", consistent = FALSE, missing = "mean",
                         bootstrap = 5000, level = 0.95, seed = 123)

complete_settings <- function(settings) {
  unknown <- setdiff(names(settings), names(DEFAULT_SETTINGS))
  if (length(unknown)) stop_user(say("Unknown settings: ", "Setting tidak dikenal: "), quote_list(unknown))
  settings <- utils::modifyList(DEFAULT_SETTINGS, settings)
  settings$consistent <- isTRUE(settings$consistent)
  check_choice(settings$scheme, say("The weighting scheme", "Weighting scheme"), SCHEMES)
  check_choice(settings$missing, say("Missing value treatment", "Penanganan missing value"), MISSING_METHODS)
  samples <- if (identical(as.numeric(settings$bootstrap), 0)) 100 else settings$bootstrap
  check_bootstrap(samples, settings$level, settings$seed)
  settings
}
