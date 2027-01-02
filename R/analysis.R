#' Menjalankan seluruh analisis
#'
#' Langkahnya sama persis dengan aplikasi grafis, sehingga hasil di layar
#' dapat diulang dari R.
#'
#' @param data `data.frame` indikator.
#' @param model Hasil [pls_model()].
#' @param settings Daftar pengaturan: `method` (`"pls"`), `scheme`, `consistent`, `missing`,
#'   `bootstrap` (0 bila tidak dijalankan), `level`, `seed`, dan `ipma`
#'   (skala jawaban untuk importance-performance map, atau `"none"`; `"columns"`
#'   memakai batas setiap indikator dari `scales`, misalnya `list(q1 = c(1, 7))`),
#'   `nca` (garis batas `"ce_fdh"` atau `"cr_fdh"`, atau `"none"`), `nca_target`
#'   (sasaran 0 sampai 100 untuk combined importance-performance map), dan
#'   `copula` (`TRUE` untuk memeriksa endogenitas dengan Gaussian copula).
#' @param cores Banyaknya inti prosesor untuk bootstrap.
#' @param rivals Daftar bernama berisi [pls_model()] lain untuk dibandingkan
#'   dengan `model`, seperti pada [compare_models()], atau `NULL`.
#' @param group Kelompok yang dibandingkan, seperti pada [compare_groups()],
#'   atau `NULL`.
#' @return `list` berisi `tables`, `statuses` (tanda per sel), `findings`, `answers`, `sentences`,
#'   `settings`, dan `sample`.
#' @examples
#' contoh <- example_survey(100)
#' hasil <- run_analysis(contoh$data, contoh$model, list(bootstrap = 100))
#' hasil$tables$r2
#' @export
run_analysis <- function(data, model, settings = list(), cores = 1, group = NULL, rivals = NULL) {
  settings <- complete_settings(settings)
  fit <- estimate_model(data, model, settings)
  usable <- is_usable(fit)
  bootstrap <- if (usable && settings$bootstrap > 0) {
    try_user(bootstrap_pls(fit, settings$bootstrap, settings$level, settings$seed, cores))
  }
  groups <- if (!is.null(group)) in_both_languages(function() compare_groups(data, model, group, settings, cores))
  prediction <- try_prediction(fit, settings$seed)
  rivals <- if (usable) rival_fits(data, rivals, settings)
  jobs <- rival_jobs(fit, rivals)
  draws <- run_parallel(seq_len(NROW(jobs)), function(k) rival_chunk(jobs[k, ], fit, rivals, settings$seed), cores)
  extras <- c(run_extras(fit, settings, cores), list(rivals = rival_summary(fit, rivals, jobs, draws, prediction)))
  analysis_result(fit, settings, bootstrap, prediction, groups, extras)
}

# Fold kecil pada PLSc dapat gagal; hasil lain tetap berguna tanpa PLSpredict.
try_prediction <- function(fit, seed) {
  if (!is_usable(fit) || !all(c("scores", "refit") %in% provides(fit))) return(NULL)
  try_user(predict_pls(fit, folds = min(10, fit$n), seed = seed))
}

# Menyusun hasil dari estimasi dan bootstrap yang sudah selesai.
analysis_result <- function(fit, settings, bootstrap = NULL, prediction = try_prediction(fit, settings$seed), groups = NULL,
                            extras = run_extras(fit, settings)) {
  extras$groups <- groups
  findings <- interpret_pls(fit, bootstrap, prediction, settings$level, extras)
  if (is.null(bootstrap) && settings$bootstrap > 0 && is_usable(fit)) {
    findings <- append(findings, in_stage("solution", list(failed_bootstrap())), 1)
  }
  answers <- path_answers(fit, bootstrap, findings)
  sound <- is_usable(fit) && is_sound(fit, bootstrap)
  list(
    ipma = if (!is.null(extras$ipma)) list(sound = sound, averages = ipma_averages(extras$ipma$table)),
    settings = settings, sample = fit$sample, version = ENGINE_VERSION, findings = findings,
    answers = answers, sentences = example_sentences(fit, bootstrap, answers),
    early = settings$bootstrap > 0 && settings$bootstrap < RECOMMENDED_SAMPLES,
    tables = result_tables(fit, bootstrap, prediction, c(extras, list(sound = sound))), statuses = cell_statuses(fit, bootstrap, extras)
  )
}

ENGINE_VERSION <- "0.5.3"
