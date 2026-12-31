#' Menjalankan seluruh analisis
#'
#' Fungsi yang sama dipakai oleh antarmuka grafis, sehingga hasil di layar
#' dapat diulang dari R.
#'
#' @param data `data.frame` indikator.
#' @param model Hasil [pls_model()].
#' @param settings Daftar pengaturan: `scheme`, `consistent`, `missing`,
#'   `bootstrap` (0 bila tidak dijalankan), `level`, `seed`, `predict`.
#' @param progress Fungsi yang menerima angka 0 sampai 1 dan nama tahap.
#' @return `list` berisi tabel hasil, temuan, laporan HTML, dan skrip R.
#' @examples
#' contoh <- example_survey(100)
#' hasil <- run_analysis(contoh$data, contoh$model, list(bootstrap = 100))
#' hasil$tables$r2
#' @export
run_analysis <- function(data, model, settings = list(), progress = function(share, stage) NULL) {
  settings <- complete_settings(settings)
  progress(0.02, "Mengestimasi model")
  fit <- estimate_pls(data, model, settings$scheme, settings$consistent, settings$missing)
  progress(0.05, "Memeriksa silang dengan cSEM")
  check <- crosscheck_csem(fit)
  prediction <- NULL
  if (settings$predict && fit$converged) {
    progress(0.1, "Menguji daya prediksi")
    prediction <- predict_pls(fit, folds = min(10, fit$n), seed = settings$seed)
  }
  bootstrap <- NULL
  if (settings$bootstrap > 0 && fit$converged) {
    bootstrap <- bootstrap_pls(fit, settings$bootstrap, settings$level, settings$seed,
                               function(share) progress(0.2 + 0.78 * share, "Menjalankan bootstrap"))
  }
  result <- list(
    settings = settings, sample = fit$sample, converged = fit$converged, crosscheck = check,
    findings = interpret_pls(fit, bootstrap, prediction),
    tables = result_tables(fit, bootstrap, prediction),
    version = as.character(utils::packageVersion("jalurpls"))
  )
  result$report <- report_html(result, model)
  result$script <- report_script(model, settings)
  result
}

DEFAULT_SETTINGS <- list(scheme = "path", consistent = FALSE, missing = "mean",
                         bootstrap = 5000, level = 0.95, seed = 123, predict = TRUE)

complete_settings <- function(settings) {
  unknown <- setdiff(names(settings), names(DEFAULT_SETTINGS))
  if (length(unknown)) stop_user("Pengaturan tidak dikenal: ", quote_list(unknown))
  settings <- utils::modifyList(DEFAULT_SETTINGS, settings)
  settings$consistent <- isTRUE(settings$consistent)
  settings$predict <- isTRUE(settings$predict)
  check_choice(settings$scheme, "Skema bobot", c("path", "factor", "centroid"))
  check_choice(settings$missing, "Penanganan data kosong", c("mean", "casewise"))
  if (!identical(as.numeric(settings$bootstrap), 0)) {
    check_number(settings$bootstrap, "Banyaknya sampel bootstrap", 100, 10000, whole = TRUE)
  }
  check_number(settings$level, "Tingkat kepercayaan", 0.5, 0.999)
  check_number(settings$seed, "Benih acak", 0, 1e9, whole = TRUE)
  settings
}

# Semua tabel berbentuk data.frame dengan nama kolom tetap; layar dan laporan
# memakai tabel yang sama.
result_tables <- function(fit, bootstrap = NULL, prediction = NULL) {
  model <- fit$model
  groups <- parameter_groups(fit)
  edges <- which(model$inner > 0, arr.ind = TRUE)
  paths <- data.frame(
    from = model$constructs[edges[, 1]], to = model$constructs[edges[, 2]],
    estimate = fit$paths[edges], f2 = fit$f2[edges], vif = fit$vif[edges]
  )
  indicators <- data.frame(
    indicator = model$item, construct = rep(model$constructs, lengths(model$block)),
    loading = unname(groups$loadings), weight = unname(groups$weights),
    vif = unname(outer_vif(fit$r, model))
  )
  if (!is.null(bootstrap)) {
    extra <- c("se", "t", "p", "lower", "upper")
    paths <- cbind(paths, bootstrap$tables$paths[extra])
    indicators <- cbind(indicators, stats::setNames(
      bootstrap$tables$loadings[c("lower", "upper")], c("loading_lower", "loading_upper")
    ), stats::setNames(
      bootstrap$tables$weights[c("lower", "upper")], c("weight_lower", "weight_upper")
    ))
  }
  simple <- function(group) {
    if (!is.null(bootstrap)) return(bootstrap$tables[[group]][-3])
    data.frame(parameter = as.character(names(groups[[group]])), estimate = unname(groups[[group]]))
  }
  list(
    paths = paths, indirect = simple("specific"), total = simple("total"),
    r2 = data.frame(construct = names(fit$r2), r2 = unname(fit$r2), r2_adjusted = unname(adjusted_r2(fit))),
    indicators = indicators,
    reliability = data.frame(construct = as.character(rownames(fit$reliability)), fit$reliability, row.names = NULL),
    htmt = simple("htmt"), fornell_larcker = fornell_larcker(fit), prediction = prediction,
    fit = data.frame(measure = "SRMR (model jenuh)",
                     value = srmr_saturated(fit$r, fit$loadings, fit$correlation, model))
  )
}

# Akar AVE di diagonal, korelasi konstruk di bawahnya.
fornell_larcker <- function(fit) {
  table <- fit$correlation
  table[upper.tri(table)] <- NA
  ave <- fit$reliability[, "ave"][rownames(table)]
  diag(table) <- sqrt(ave)
  data.frame(construct = rownames(table), table, row.names = NULL, check.names = FALSE)
}
