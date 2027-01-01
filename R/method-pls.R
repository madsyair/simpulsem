# Metode PLS-SEM dan PLSc menurut kontrak di method.R.
pls_method <- function() {
  analysis_method(
    "pls", "PLS-SEM",
    defaults = list(scheme = "path", consistent = FALSE, missing = "mean", bootstrap = 5000, level = 0.95, seed = 123, ipma = "none"),
    check = check_pls_settings,
    estimate = function(data, model, settings) estimate_pls(data, model, settings$scheme, settings$consistent, settings$missing),
    crosscheck = "crosscheck_csem(estimate_pls(data, model, settings$scheme, settings$consistent, settings$missing))"
  )
}

check_pls_settings <- function(settings) {
  if (!isTRUE(settings$consistent) && !isFALSE(settings$consistent)) {
    stop_user(say("The setting \"consistent\" must be TRUE or FALSE.", "Setting \"consistent\" harus TRUE atau FALSE."))
  }
  check_choice(settings$scheme, say("The weighting scheme", "Weighting scheme"), SCHEMES)
  check_choice(settings$missing, say("Missing value treatment", "Penanganan missing value"), MISSING_METHODS)
  check_ipma_scale(settings$ipma, settings$scales)
}

#' @export
refit.pls_fit <- function(fit, x, model = fit$model, start = fit) fit_matrix(x, model, fit$settings, start)

# PLSc tidak punya skor yang sesuai dengan koefisiennya, tetapi skor kompositnya
# tetap ada dan dipakai MICOM, PLSpredict, dan pemeriksaan asumsi.
#' @export
provides.pls_fit <- function(fit) c("loadings", "weights", "scores", "paths", "refit")
