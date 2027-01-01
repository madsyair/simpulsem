# Daftar metode analisis dan pengaturannya. Kontraknya ada di method.R.

analysis_methods <- function() list(pls_method())

method_of <- function(settings) {
  methods <- analysis_methods()
  keys <- vapply(methods, function(method) method$key, "")
  key <- settings[["method"]] %||% keys[1]
  check_choice(key, say("The analysis method", "Metode analisis"), keys)
  methods[[match(key, keys)]]
}

estimate_model <- function(data, model, settings) method_of(settings)$estimate(data, model, settings)

complete_settings <- function(settings) {
  if (length(settings) && (is.null(names(settings)) || !all(nzchar(names(settings))))) {
    stop_user(say("Every setting needs a name, for example bootstrap = 500.", "Setiap setting perlu nama, misalnya bootstrap = 500."))
  }
  method <- method_of(settings)
  # `scales` hanya ada bila diisi: batas jawaban per indikator untuk IPMA.
  unknown <- setdiff(names(settings), c("method", names(method$defaults), if ("ipma" %in% names(method$defaults)) "scales"))
  if (length(unknown)) stop_user(say("Unknown settings: ", "Setting tidak dikenal: "), quote_list(unknown))
  settings <- utils::modifyList(c(list(method = method$key), method$defaults), settings)
  method$check(settings)
  samples <- if (identical(as.numeric(settings$bootstrap), 0)) 100 else settings$bootstrap
  check_bootstrap(samples, settings$level, settings$seed)
  settings
}
