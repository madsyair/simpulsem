# Pengaturan analisis: nilai bawaan dan pemeriksaannya. Engine, modul, dan
# jembatan web memakai daftar yang sama.

DEFAULT_SETTINGS <- list(scheme = "path", consistent = FALSE, missing = "mean",
                         bootstrap = 5000, level = 0.95, seed = 123, ipma = "none")

# "none" berarti tidak ditampilkan; "data" memakai nilai terkecil dan terbesar
# yang muncul di data; selain itu batas skala jawaban kuesioner.
IPMA_SCALES <- c("none", "data", "1-4", "1-5", "1-6", "1-7", "1-10", "0-10")

complete_settings <- function(settings) {
  unknown <- setdiff(names(settings), names(DEFAULT_SETTINGS))
  if (length(unknown)) stop_user(say("Unknown settings: ", "Setting tidak dikenal: "), quote_list(unknown))
  if (length(settings) && (is.null(names(settings)) || !all(nzchar(names(settings))))) {
    stop_user(say("Every setting needs a name, for example bootstrap = 500.", "Setiap setting perlu nama, misalnya bootstrap = 500."))
  }
  settings <- utils::modifyList(DEFAULT_SETTINGS, settings)
  if (!isTRUE(settings$consistent) && !isFALSE(settings$consistent)) {
    stop_user(say("The setting \"consistent\" must be TRUE or FALSE.", "Setting \"consistent\" harus TRUE atau FALSE."))
  }
  check_choice(settings$scheme, say("The weighting scheme", "Weighting scheme"), SCHEMES)
  check_choice(settings$missing, say("Missing value treatment", "Penanganan missing value"), MISSING_METHODS)
  check_choice(settings$ipma, say("The IPMA scale", "Skala IPMA"), IPMA_SCALES)
  samples <- if (identical(as.numeric(settings$bootstrap), 0)) 100 else settings$bootstrap
  check_bootstrap(samples, settings$level, settings$seed)
  settings
}

check_bootstrap <- function(samples, level, seed) {
  check_number(samples, say("The number of bootstrap samples", "Jumlah bootstrap sample"), 100, 10000, whole = TRUE)
  check_number(level, say("The confidence level", "Confidence level"), 0.5, 0.999)
  check_number(seed, say("The random seed", "Random seed"), 0, 1e9, whole = TRUE)
}
