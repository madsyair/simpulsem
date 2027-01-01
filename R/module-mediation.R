# Modul mediasi: indirect effect spesifik dan jenisnya.

# Jenis mediasi menurut Zhao, Lynch, dan Chen (2010), sebagai kode.
mediation_types <- function(fit, bootstrap) {
  model <- fit$model
  indirect <- bootstrap$tables$specific
  paths <- bootstrap$tables$paths
  vapply(seq_along(model$routes), function(k) {
    route <- model$routes[[k]]
    if (is_conditional(model, route)) return("conditional")
    direct_varies <- length(conditioned_on(model, route[1], route[length(route)])) > 0
    direct <- match(path_label(route[1], route[length(route)]), paths$parameter)
    if (includes_zero(indirect[k, ])) return("unsupported")
    if (is.na(direct)) return("unclassified")
    if (direct_varies) return("varies")
    if (includes_zero(paths[direct, ])) return("full")
    if (sign(paths$estimate[direct]) == sign(indirect$estimate[k])) "complementary" else "competitive"
  }, "")
}

# Rute bersyarat: salah satu jalurnya punya interaksi. Interaksi di jalur
# langsung tidak mengubah indirect effect, hanya jenis mediasinya.
is_conditional <- function(model, route) {
  any(lengths(Map(function(a, b) conditioned_on(model, a, b), route[-length(route)], route[-1])) > 0)
}

mediation_text <- function(types) {
  texts <- c(
    conditional = say("not classified; depends on an interaction", "tidak diklasifikasikan; bergantung pada interaksi"),
    unsupported = say("not significant", "tidak signifikan"),
    varies = say("significant; type depends on the interaction on the direct path", "signifikan; jenisnya bergantung pada interaksi di jalur langsung"),
    unclassified = say("significant; type unknown without a direct path", "signifikan; jenisnya tidak dapat ditentukan tanpa jalur langsung"),
    full = say("indirect-only; the direct path is not significant", "indirect-only; jalur langsungnya tidak signifikan"),
    complementary = say("complementary (partial mediation)", "complementary (partial mediation)"),
    competitive = say("competitive (partial mediation)", "competitive (partial mediation)")
  )
  unname(texts[types])
}

judge_mediation <- function(fit, bootstrap) {
  if (is.null(bootstrap) || !length(fit$model$routes)) return(list())
  types <- mediation_types(fit, bootstrap)
  conditional <- if (any(types == "conditional")) {
    finding("info", say("Mediation that depends on an interaction", "Mediasi yang bergantung pada interaksi"), say(
      paste("These indirect effects include a path with an interaction or quadratic effect: %s.",
            "The numbers in the table hold only at the average of the interacting constructs. The effect can be weaker, stronger, or opposite at other levels."),
      paste("Indirect effect ini memuat jalur dengan interaksi atau quadratic effect: %s.",
            "Angka di tabel hanya berlaku pada rata-rata konstruk yang berinteraksi. Pada tingkat lain, efeknya bisa lebih lemah, lebih kuat, atau berlawanan arah."),
      quote_list(fit$model$index$labels$specific[types == "conditional"])
    ), "indirect")
  }
  supported <- !types %in% c("unsupported", "conditional")
  if (all(types == "conditional")) return(list(conditional))
  if (!any(supported)) {
    return(with_conditional(conditional, finding("info", say("No significant mediation", "Tidak ada mediasi yang signifikan"), if (is.null(conditional)) say(
      "The intervals of all indirect effects include zero.", "Interval semua indirect effect memuat nol."
    ) else say("The intervals of the other indirect effects include zero.", "Interval indirect effect lainnya memuat nol."), "indirect")))
  }
  routes <- split(fit$model$index$labels$specific[supported], mediation_text(types[supported]))
  text <- paste0(names(routes), ": ", vapply(routes, quote_list, ""), ".")
  substr(text, 1, 1) <- toupper(substr(text, 1, 1))
  with_conditional(conditional, finding("info", say("Significant mediation", "Mediasi yang signifikan"), paste(text, collapse = " "), "indirect"))
}

with_conditional <- function(conditional, main) Filter(Negate(is.null), list(main, conditional))

mediation_module <- function() {
  module(
    "mediation", stage = "structural",
    tables = function() {
      parameter <- parameter_columns()
      list(
        indirect = list(
          title = "Specific indirect effects",
          note = say(
            paste("Indirect effects that run through a mediator. Complementary: the direct and indirect effects have the same sign.",
                  "Competitive: they have opposite signs. Indirect-only: the direct path is not significant (often called full mediation)."),
            paste("Indirect effect yang melewati mediator. Complementary: direct dan indirect effect bertanda sama.",
                  "Competitive: tandanya berlawanan. Indirect-only: jalur langsungnya tidak signifikan (sering disebut full mediation).")
          ),
          columns = c(parameter, list(type = column(say("Type of mediation", "Jenis mediasi"), "text")))
        )
      )
    },
    data = function(result) {
      table <- parameter_table(result, "specific")
      if (!is.null(result$bootstrap)) table$type <- mediation_text(mediation_types(result$fit, result$bootstrap))
      list(indirect = table)
    },
    findings = function(result) if (result$sound) judge_mediation(result$fit, result$bootstrap)
  )
}
