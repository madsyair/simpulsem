# Metode PLS-SEM dan PLSc menurut kontrak di method.R.
pls_method <- function() {
  analysis_method(
    "pls", "PLS-SEM",
    defaults = list(scheme = "path", consistent = FALSE, missing = "mean", bootstrap = 5000, level = 0.95, seed = 123, ipma = "none",
                    nca = "none", nca_target = 85, copula = FALSE),
    check = check_pls_settings,
    estimate = function(data, model, settings) {
      fit <- estimate_pls(data, model, settings$scheme, settings$consistent, settings$missing)
      if (copula_wanted(settings) && !settings$consistent && fit$converged) with_copula(fit) else fit
    },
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
  check_choice(settings$nca, say("The NCA ceiling line", "Garis batas NCA"), NCA_CEILINGS)
  if (settings$nca != "none" && settings$ipma != "none") check_number(settings$nca_target, say("The target level", "Tingkat sasaran"), 1, 100)
  if (!isTRUE(settings$copula) && !isFALSE(settings$copula)) {
    stop_user(say("The setting \"copula\" must be TRUE or FALSE.", "Setting \"copula\" harus TRUE atau FALSE."))
  }
}

#' @export
refit.pls_fit <- function(fit, x, model = fit$model, start = fit) fit_matrix(x, model, fit$settings, start)

# PLSc tidak punya skor yang sesuai dengan koefisiennya, tetapi skor kompositnya
# tetap ada dan dipakai MICOM, PLSpredict, dan pemeriksaan asumsi.
#' @export
provides.pls_fit <- function(fit) c("loadings", "weights", "scores", "paths", "refit")
