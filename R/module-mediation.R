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

# Untuk moderator dua nilai, indirect effect kedua kelompoknya disebutkan.
group_effects <- function(fit, m) {
  values <- two_levels(fit, m$moderator)
  if (is.null(values)) return("")
  effect <- effect_at(fit, m, values)
  say(" \"%s\" has only two values, so use these instead of \u22121 SD and +1 SD: the indirect effect %s is %s in the lower group and %s in the higher group.",
      " \"%s\" hanya punya dua nilai, jadi pakailah ini sebagai ganti \u22121 SD dan +1 SD: indirect effect %s adalah %s di kelompok rendah dan %s di kelompok tinggi.",
      m$moderator, quote_each(route_label(m$route)), number_text(effect[1]), number_text(effect[2]))
}

has_three_way <- function(route, model) any(mapply(in_three_way, route[-length(route)], route[-1], MoreArgs = list(model = model)))

# Index terhadap satu moderator pada tiga tingkat setiap moderator di ruas lain.
joint_index_text <- function(fit, m) {
  paste(vapply(m$others, function(other) {
    groups <- two_levels(fit, other)
    if (!is.null(groups)) {
      values <- index_at(fit, m, other, groups)
      return(say("The index of %1$s for \"%2$s\" itself depends on \"%3$s\": %4$s in its lower group and %5$s in its higher group",
                 "Index %1$s terhadap \"%2$s\" sendiri bergantung pada \"%3$s\": %4$s di kelompok rendahnya dan %5$s di kelompok tingginya",
                 quote_each(route_label(m$route)), m$moderator, other, number_text(values[1]), number_text(values[2])))
    }
    values <- index_at(fit, m, other)
    say("The index of %1$s for \"%2$s\" itself depends on \"%3$s\": %4$s at \u22121 SD, %5$s at the average, and %6$s at +1 SD",
        "Index %1$s terhadap \"%2$s\" sendiri bergantung pada \"%3$s\": %4$s pada \u22121 SD, %5$s pada rata-rata, dan %6$s pada +1 SD",
        quote_each(route_label(m$route)), m$moderator, other, number_text(values[1]), number_text(values[2]), number_text(values[3]))
  }, ""), collapse = ". ")
}

has_quadratic <- function(route, model) any(unlist(Map(function(a, b) a %in% conditioned_on(model, a, b), route[-length(route)], route[-1])))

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
  conditional <- if (any(types == "conditional")) judge_conditional(fit, bootstrap, fit$model$index$labels$specific[types == "conditional"])
  supported <- !types %in% c("unsupported", "conditional")
  if (all(types == "conditional")) return(conditional)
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

with_conditional <- function(conditional, main) c(list(main), conditional)

# Hasil uji index of moderated mediation (F-25). Rute tanpa satu index tetap
# disebut beserta sebabnya.
judge_conditional <- function(fit, bootstrap, routes) {
  all <- fit$model$index$moderated
  linear <- vapply(all, function(m) m$linear, NA)
  partly <- vapply(all, function(m) length(m$others) > 0, NA)
  described <- vapply(all, function(m) route_label(m$route), "")
  table <- bootstrap$tables$moderated
  effects <- matrix(bootstrap$tables$conditional$estimate, nrow = length(SLOPE_LEVELS))
  significant <- rep(FALSE, length(all))
  significant[linear] <- !includes_zero(table)
  changes <- vapply(which(significant), function(k) {
    say("%s depends on \"%s\": %s at \u22121 SD, %s at the average, and %s at +1 SD",
        "%s bergantung pada \"%s\": %s pada \u22121 SD, %s pada rata-rata, dan %s pada +1 SD",
        quote_each(described[k]), all[[k]]$moderator, number_text(effects[1, k]), number_text(effects[2, k]), number_text(effects[3, k]))
  }, "")
  unproven <- vapply(which(linear & !significant & !partly), function(k) sprintf("%s (%s)", quote_each(described[k]), all[[k]]$moderator), "")
  curved <- vapply(which(!linear), function(k) sprintf("%s (%s)", quote_each(described[k]), all[[k]]$moderator), "")
  groups <- paste(vapply(which(significant | !linear), function(k) group_effects(fit, all[[k]]), ""), collapse = "")
  joint <- vapply(which(linear & partly), function(k) joint_index_text(fit, all[[k]]), "")
  curves <- vapply(fit$model$routes, has_quadratic, NA, model = fit$model)
  quadratic <- intersect(routes, fit$model$index$labels$specific[curves])
  tangled <- intersect(routes, fit$model$index$labels$specific[vapply(fit$model$routes, has_three_way, NA, model = fit$model)])
  mirrored <- setdiff(routes, c(described, quadratic, tangled))
  Filter(Negate(is.null), list(
    if (length(changes)) finding("info", say("Indirect effects that depend on a moderator", "Indirect effect yang bergantung pada moderator"), paste0(say(
      paste("The index of moderated mediation is significant. %s. Report the indirect effect at these levels instead of one number,",
            "and check in the conditional indirect effects table at which levels its interval excludes zero."),
      paste("Index of moderated mediation signifikan. %s. Laporkan indirect effect pada tingkat-tingkat ini, bukan satu angka saja,",
            "dan lihat di tabel conditional indirect effect pada tingkat mana intervalnya tidak memuat nol."),
      paste(changes, collapse = "; ")
    ), groups), "moderated"),
    if (length(unproven)) finding("info", say("Moderated mediation is not established", "Moderated mediation belum terbukti"), say(
      paste("There is not enough evidence that these indirect effects change with the moderator in brackets: %s.",
            "This is not proof that they are the same at every level. The indirect effect itself can still be different from zero."),
      paste("Di data ini belum cukup bukti bahwa indirect effect berikut berubah menurut moderator di dalam kurung: %s.",
            "Ini bukan bukti bahwa besarnya sama di semua tingkat. Indirect effect-nya sendiri tetap dapat berbeda dari nol."),
      paste(unproven, collapse = ", ")
    ), "moderated"),
    if (length(curved)) finding("info", say("No single index for some indirect effects", "Sebagian indirect effect tidak punya satu index"), paste0(say(
      paste("The moderator in brackets changes more than one part of the route: %s. The indirect effect then does not change by a constant amount,",
            "so one index would mislead. Read the conditional indirect effects instead."),
      paste("Moderator di dalam kurung mengubah lebih dari satu ruas rute: %s. Besar perubahan indirect effect-nya tidak tetap,",
            "jadi satu index akan menyesatkan. Baca conditional indirect effect-nya."),
      paste(curved, collapse = ", ")
    ), if (!length(changes)) groups), "conditional"),
    if (length(joint)) finding("info", say("Indirect effects with a moderator on more than one path", "Indirect effect dengan moderator di lebih dari satu ruas"), say(
      paste("%s. The table tests the index only at the average of the other moderator, so a result that is not significant there",
            "does not mean that the indirect effect is the same at every level."),
      paste("%s. Tabel hanya menguji index pada rata-rata moderator lainnya, jadi hasil yang tidak signifikan di sana",
            "tidak berarti indirect effect-nya sama di semua tingkat."), paste(joint, collapse = ". ")
    ), "moderated"),
    if (length(tangled)) finding("info", say("Indirect effects with a three-way interaction", "Indirect effect yang memuat interaksi tiga arah"), say(
      "%s: this effect changes with two moderators at once, so the number in the table holds only at their average. SimpulSEM does not test how it changes.",
      "%s: besarnya berubah menurut dua moderator sekaligus, jadi angka di tabel hanya berlaku pada rata-rata keduanya. SimpulSEM tidak menguji perubahannya.",
      quote_list(tangled)
    ), "indirect"),
    if (length(quadratic)) finding("info", say("Indirect effects with a quadratic effect", "Indirect effect yang memuat quadratic effect"), say(
      "%s: one of the paths is curved, so the number in the table holds only at the average. SimpulSEM does not test how it changes.",
      "%s: salah satu jalurnya melengkung, jadi angka di tabel hanya berlaku pada rata-rata. SimpulSEM tidak menguji perubahannya.",
      quote_list(quadratic)
    ), "indirect"),
    if (length(mirrored)) finding("info", say("Indirect effects that start from the moderator", "Indirect effect yang berawal dari moderator"), say(
      "%s: an interaction works both ways, so its index is the same number and is not listed again. The number in the table holds only at the average.",
      "%s: interaksi berlaku dua arah, jadi index-nya angka yang sama dan tidak ditulis lagi. Angka di tabel hanya berlaku pada rata-rata.",
      quote_list(mirrored)
    ), "indirect")
  ))
}

# Batas interval yang dibulatkan menjadi 0,000 tidak menunjukkan di sisi mana nol berada.
with_exclusion <- function(table) {
  if (is.null(table$lower) || !nrow(table)) return(table)
  cbind(table, excludes = ifelse(includes_zero(table), say("no", "tidak"), say("yes", "ya")))
}

mediation_module <- function() {
  module(
    "mediation", stage = "structural",
    tables = function() {
      parameter <- parameter_columns()
      excludes <- list(excludes = column(say("Interval excludes zero?", "Interval tidak memuat nol?"), "text"))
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
        ),
        moderated = list(
          title = "Index of moderated mediation",
          note = say(
            paste("How much the indirect effect changes when the moderator in brackets rises by 1 SD. If the interval excludes zero, the indirect",
                  "effect depends on the moderator. Any other moderators are held at their average."),
            paste("Besarnya perubahan indirect effect bila moderator di dalam kurung naik 1 SD. Bila intervalnya tidak memuat nol, indirect effect",
                  "itu bergantung pada moderatornya. Moderator lain, bila ada, berada pada rata-ratanya.")
          ),
          columns = c(utils::modifyList(parameter, list(estimate = column("Index"))), excludes)
        ),
        conditional = list(
          title = "Conditional indirect effects",
          note = say(
            "The indirect effect at a low (\u22121 SD), average, and high (+1 SD) level of the moderator in brackets.",
            "Indirect effect pada tingkat rendah (\u22121 SD), rata-rata (mean), dan tinggi (+1 SD) dari moderator di dalam kurung."
          ),
          columns = c(parameter, excludes)
        )
      )
    },
    data = function(result) {
      table <- parameter_table(result, "specific")
      if (!is.null(result$bootstrap)) table$type <- mediation_text(mediation_types(result$fit, result$bootstrap))
      list(indirect = table, moderated = with_exclusion(parameter_table(result, "moderated")), conditional = with_exclusion(parameter_table(result, "conditional")))
    },
    findings = function(result) if (result$sound) judge_mediation(result$fit, result$bootstrap)
  )
}
