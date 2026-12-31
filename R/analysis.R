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
#' @return `list` berisi `tables`, `findings`, `answers`, `sentences`,
#'   `settings`, dan `sample`.
#' @examples
#' contoh <- example_survey(100)
#' hasil <- run_analysis(contoh$data, contoh$model, list(bootstrap = 100))
#' hasil$tables$r2
#' @export
run_analysis <- function(data, model, settings = list(), cores = 1) {
  settings <- complete_settings(settings)
  fit <- estimate_pls(data, model, settings$scheme, settings$consistent, settings$missing)
  usable <- judge_solution(fit)$status != "bad"
  bootstrap <- if (usable && settings$bootstrap > 0) {
    bootstrap_pls(fit, settings$bootstrap, settings$level, settings$seed, cores)
  }
  analysis_result(fit, settings, bootstrap)
}

# Menyusun hasil dari estimasi dan bootstrap yang sudah selesai.
analysis_result <- function(fit, settings, bootstrap = NULL) {
  prediction <- if (judge_solution(fit)$status != "bad") {
    # Lipatan kecil pada PLSc dapat gagal; hasil lain tetap berguna.
    tryCatch(predict_pls(fit, folds = min(10, fit$n), seed = settings$seed),
             simpulsem_user_error = function(e) NULL)
  }
  findings <- interpret_pls(fit, bootstrap, prediction, settings$level)
  answers <- path_answers(fit, bootstrap, findings)
  list(
    settings = settings, sample = fit$sample, version = ENGINE_VERSION, findings = findings,
    answers = answers, sentences = example_sentences(fit, bootstrap, answers),
    tables = result_tables(fit, bootstrap, prediction)
  )
}

ENGINE_VERSION <- "0.2.0"

DEFAULT_SETTINGS <- list(scheme = "path", consistent = FALSE, missing = "mean",
                         bootstrap = 5000, level = 0.95, seed = 123)

complete_settings <- function(settings) {
  unknown <- setdiff(names(settings), names(DEFAULT_SETTINGS))
  if (length(unknown)) stop_user("Pengaturan tidak dikenal: ", quote_list(unknown))
  settings <- utils::modifyList(DEFAULT_SETTINGS, settings)
  settings$consistent <- isTRUE(settings$consistent)
  check_choice(settings$scheme, "Skema bobot", SCHEMES)
  check_choice(settings$missing, "Penanganan data kosong", MISSING_METHODS)
  samples <- if (identical(as.numeric(settings$bootstrap), 0)) 100 else settings$bootstrap
  check_bootstrap(samples, settings$level, settings$seed)
  settings
}
