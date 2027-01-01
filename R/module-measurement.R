# Modul pengukuran: loading, reliabilitas, HTMT, dan indikator formatif.
# `model$measured` memuat konstruk di semua tingkat, termasuk komponen
# higher-order construct.

# Konstruk reflektif dengan dua indikator atau lebih.
is_scale <- function(model) model$mode == "reflective" & lengths(model$block) > 1

judge_loadings <- function(fit) {
  model <- fit$model$measured
  rows <- unlist(model$block[is_scale(model)])
  if (!length(rows)) return(list())
  values <- parameter_groups(fit)$loadings[rows]
  reversed <- names(values)[values <= -LOADING_WEAK]
  status <- loading_status(values)
  weak <- setdiff(names(values)[status == "bad"], reversed)
  middle <- names(values)[status == "warn"]
  good <- number_text(LOADING_GOOD)
  low <- number_text(LOADING_WEAK, 2)
  found <- c(
    if (length(reversed)) list(finding("bad", say("Indicators that seem reverse-worded", "Indikator yang tampaknya berupa pernyataan negatif (reverse-coded)"), say(
      "Negative loadings: %s. If the wording is negative, reverse the scores in the data file (e.g. 1 becomes 5) and open the file again.",
      "Loading negatif: %s. Bila kalimatnya memang negatif, balik skornya di file data (misalnya 1 menjadi 5), lalu buka lagi file itu.",
      quote_list(reversed)
    ), "indicators")),
    if (length(weak)) list(finding("bad", say("Indicators that barely measure their construct", "Indikator yang hampir tidak mengukur konstruknya"), say(
      "Loadings below %2$s: %1$s. Check the wording and the coding before you decide to drop them.",
      "Loading di bawah %2$s: %1$s. Periksa isi pernyataan dan pengodean angkanya sebelum memutuskan membuangnya.", quote_list(weak), low
    ), "indicators")),
    if (length(middle)) list(finding("warn", say("Some loadings are only moderate", "Ada loading yang kurang kuat"), say(
      "Loadings between %2$s and %3$s: %1$s. Remove them only if AVE or reliability improves and the construct keeps its meaning.",
      "Loading di antara %2$s dan %3$s: %1$s. Hapus hanya bila AVE atau reliabilitas membaik dan makna konstruk tetap utuh.",
      quote_list(middle), low, good
    ), "indicators"))
  )
  if (length(found)) return(found)
  list(finding("ok", say("Loadings are sufficient", "Loading memadai"), say(
    "All reflective loadings reach %s.", "Semua loading reflektif mencapai %s.", good
  ), "indicators"))
}

judge_reliability <- function(fit) {
  table <- fit$reliability
  if (!nrow(table)) return(list())
  good <- number_text(RELIABILITY_GOOD, 2)
  weakest <- low_status(pmin(table[, "rho_a"], table[, "rho_c"]), RELIABILITY_GOOD, RELIABILITY_POOR)
  poor <- rownames(table)[weakest == "bad"]
  low <- rownames(table)[weakest == "warn"]
  high <- rownames(table)[which(table[, "rho_c"] > RELIABILITY_REDUNDANT)]
  improper <- rownames(table)[which(table[, "rho_a"] > 1)]
  poor_ave <- rownames(table)[low_status(table[, "ave"], AVE_GOOD) == "warn"]
  found <- c(
    if (length(poor)) list(finding("bad", say("Reliability is too low", "Reliabilitas terlalu rendah"), say(
      "rho_A or rho_C is below %s for %s: the indicators are not consistent with each other.",
      "rho_A atau rho_C di bawah %s pada %s: indikatornya tidak konsisten satu sama lain.",
      number_text(RELIABILITY_POOR, 2), quote_list(poor)
    ), "reliability")),
    if (length(low)) list(finding("warn", say("Reliability is low", "Reliabilitas rendah"), say(
      "rho_A or rho_C between %2$s and %3$s: %1$s. This is acceptable only in exploratory research.",
      "rho_A atau rho_C di antara %2$s dan %3$s: %1$s. Ini hanya diterima pada penelitian eksploratori.",
      quote_list(low), number_text(RELIABILITY_POOR, 2), good
    ), "reliability")),
    if (length(high)) list(finding("warn", say("Reliability is suspiciously high", "Reliabilitas terlalu tinggi"), say(
      "rho_C above %2$s: %1$s. The indicators may ask the same thing in different words.",
      "rho_C di atas %2$s: %1$s. Indikatornya mungkin menanyakan hal yang sama dengan kata berbeda.",
      quote_list(high), number_text(RELIABILITY_REDUNDANT, 2)
    ), "reliability")),
    if (length(improper)) list(finding("warn", say("rho_A cannot be used", "rho_A tidak dapat dipakai"), say(
      paste("rho_A exceeds 1 for %s, which happens when indicators or relationships are weak.",
            "Standard PLS-SEM does not use rho_A, so the paths are not affected. Judge reliability by rho_C."),
      paste("rho_A di atas 1 pada %s, yang terjadi bila indikator atau hubungannya lemah.",
            "PLS-SEM standar tidak memakai rho_A, jadi jalurnya tidak terpengaruh. Nilai reliabilitas dengan rho_C."),
      quote_list(improper)
    ), "reliability")),
    if (length(poor_ave)) list(finding("warn", say("Convergent validity is not established", "Validitas konvergen belum terpenuhi"), say(
      "AVE is below %s for %s: the construct explains less than half of the variance of its indicators.",
      "AVE di bawah %s pada %s: konstruk menjelaskan kurang dari separuh varians indikatornya.",
      number_text(AVE_GOOD, 2), quote_list(poor_ave)
    ), "reliability"))
  )
  if (length(found)) return(found)
  list(finding("ok", say("Reliability and convergent validity are sufficient", "Reliabilitas dan validitas konvergen memadai"), say(
    "rho_A and rho_C reach %s and AVE reaches %s for every reflective construct with several indicators.",
    "rho_A dan rho_C mencapai %s, dan AVE mencapai %s pada semua konstruk reflektif dengan beberapa indikator.",
    good, number_text(AVE_GOOD, 2)
  ), "reliability"))
}

judge_htmt <- function(fit, bootstrap) {
  values <- parameter_groups(fit)$htmt
  if (!length(values)) return(list())
  tested <- !is.null(bootstrap)
  upper <- if (tested) bootstrap$tables$htmt$upper else values
  status <- htmt_status(values, upper)
  endless <- is.infinite(values)
  severe <- status == "bad" & !endless
  uncertain <- status == "warn"
  strict <- number_text(HTMT_STRICT, 2)
  loose <- number_text(HTMT_LOOSE, 2)
  wide <- uncertain & upper > HTMT_WIDE
  found <- c(
    if (any(endless)) list(finding("bad", say("HTMT cannot be calculated", "HTMT tidak dapat dihitung"), say(
      "For %s, the indicators of one construct are not correlated at all, so HTMT has no finite value. Fix the indicators first.",
      "Pada %s, indikator salah satu konstruk tidak berkorelasi sama sekali, sehingga HTMT tidak punya nilai. Perbaiki dahulu indikatornya.",
      quote_list(names(values)[endless])
    ), "htmt")),
    if (any(severe)) list(finding("bad", say("Some constructs are hard to tell apart", "Ada konstruk yang sulit dibedakan"), say(
      "HTMT is %s or higher for %s. Respondents may see them as the same thing.",
      "HTMT %s atau lebih pada %s. Responden mungkin menganggap keduanya hal yang sama.",
      loose, quote_list(names(values)[severe])
    ), "htmt")),
    if (any(uncertain)) list(finding("warn", say("Discriminant validity is uncertain", "Validitas diskriminan belum meyakinkan"), say(
      "For %s, HTMT is %s or higher, or its upper bound reaches %s. That is acceptable only for conceptually similar constructs.",
      "Pada %s, HTMT %s atau lebih, atau batas atas intervalnya mencapai %s. Ini hanya wajar bila konsepnya memang mirip.",
      quote_list(names(values)[uncertain]), strict, loose
    ), "htmt")),
    if (any(wide)) list(finding("warn", say("The HTMT interval is very wide", "Interval HTMT sangat lebar"), say(
      "For %s, the upper bound is above %s. The indicators of a construct are only weakly related; it does not mean the concepts are alike. Check the loadings.",
      "Pada %s, batas atasnya di atas %s. Indikator sebuah konstruk hanya berkaitan lemah; ini bukan tanda konsepnya mirip. Periksa loading-nya.",
      quote_list(names(values)[wide]), number_text(HTMT_WIDE, 1)
    ), "htmt"))
  )
  if (length(found)) return(found)
  title <- say("Discriminant validity is sufficient", "Validitas diskriminan memadai")
  text <- if (tested) {
    say("All HTMT values are below %s and their upper bounds are below %s.",
        "Semua HTMT di bawah %s dan batas atas intervalnya di bawah %s.", strict, loose)
  } else {
    say("All HTMT values are below %s. Their uncertainty has not been tested.",
        "Semua HTMT di bawah %s. Ketidakpastiannya belum diuji.", strict)
  }
  list(finding("ok", title, text, "htmt"))
}

judge_formative <- function(fit, bootstrap) {
  model <- fit$model$measured
  formative <- which(model$mode == "formative")
  if (!length(formative)) return(list())
  position <- unlist(model$block[formative])
  items <- model$item[position]
  vif <- indicator_vif(fit)[position]
  status <- vif_status(max(vif))
  collinearity <- if (status == "") {
    finding("ok", say("Formative indicators are not collinear", "Tidak ada multikolinearitas antarindikator formatif"), say(
      "All VIF values are below %d.", "Semua VIF di bawah %d.", VIF_IDEAL
    ), "indicators")
  } else {
    finding(status, say("Formative indicators are collinear", "Ada multikolinearitas antarindikator formatif"), say(
      "VIF of %2$d or more: %1$s. Their weights may change sign or become too large.",
      "VIF %2$d atau lebih: %1$s. Weight-nya dapat berubah tanda atau menjadi terlalu besar.",
      quote_list(items[vif >= VIF_IDEAL]), VIF_IDEAL
    ), "indicators")
  }
  unsure <- if (is.null(bootstrap)) character(0) else items[includes_zero(bootstrap$tables$weights[position, ])]
  unasked <- setdiff(names(formative), names(fit$model$globals))
  c(
    list(collinearity),
    if (length(unsure)) list(finding("warn", say("Some formative weights are uncertain", "Sebagian weight formatif belum meyakinkan"), say(
      "The weight intervals of %s include zero. Do not drop them right away: keep them if the loading is %s or higher or the content matters.",
      "Interval weight %s memuat nol. Jangan langsung dihapus: pertahankan bila loading-nya %s atau lebih, atau bila isinya penting.",
      quote_list(unsure), number_text(LOADING_KEEP, 2)
    ), "indicators")),
    list(finding("info", say("Formative constructs", "Konstruk formatif"), paste(c(
      say("Do not judge formative constructs by alpha, AVE, or HTMT.", "Jangan menilai konstruk formatif dengan alpha, AVE, atau HTMT."),
      if (length(unasked)) {
        say("To check their convergent validity, choose an overall question for %s (redundancy analysis).",
            "Untuk memeriksa validitas konvergennya, pilih pertanyaan global untuk %s (redundancy analysis).", quote_list(unasked))
      }
    ), collapse = " ")))
  )
}

judge_single_items <- function(fit) {
  single <- names(which(lengths(fit$model$measured$block) == 1))
  if (!length(single)) return(list())
  list(finding("info", say("Single-item constructs", "Konstruk dengan satu indikator"), say(
    "Constructs with one indicator: %s. Their reliability and validity cannot be tested, and a loading of 1 is not a sign of quality.",
    "Konstruk dengan satu indikator: %s. Reliabilitas dan validitasnya tidak dapat diuji, dan loading 1 bukan tanda mutu.", quote_list(single)
  )))
}

# Akar AVE di diagonal, korelasi konstruk di bawahnya.
fornell_larcker <- function(fit) {
  table <- fit$correlation
  table[upper.tri(table)] <- NA
  ave <- stats::setNames(fit$reliability[, "ave"], rownames(fit$reliability))
  diag(table) <- sqrt(ave[rownames(table)])
  data.frame(construct = rownames(table), table, row.names = NULL, check.names = FALSE)
}

measurement_tables <- function() {
  construct <- construct_column()
  indicator <- indicator_column()
  lower <- column(say("Lower bound", "Batas bawah"))
  upper <- column(say("Upper bound", "Batas atas"))
  list(
    indicators = list(
      title = "Outer loadings and weights",
      note = say("Read loadings for reflective constructs and weights for formative constructs.",
                 "Baca loading untuk konstruk reflektif dan weight untuk konstruk formatif."),
      columns = list(
        indicator = indicator, construct = construct, loading = column("Loading"),
        loading_lower = column(say("Loading: lower bound", "Loading: batas bawah")), loading_upper = column(say("Loading: upper bound", "Loading: batas atas")),
        weight = column("Weight"), weight_lower = column(say("Weight: lower bound", "Weight: batas bawah")),
        weight_upper = column(say("Weight: upper bound", "Weight: batas atas")), vif = column("VIF")
      )
    ),
    reliability = list(
      title = "Construct reliability and validity",
      note = say("How consistently the indicators measure their construct. Reflective constructs with two or more indicators only.",
                 "Seberapa konsisten indikator mengukur konstruknya. Hanya untuk konstruk reflektif dengan dua indikator atau lebih."),
      columns = list(
        construct = construct, alpha = column("Cronbach's alpha"),
        rho_a = column("rho_A"), rho_c = column("rho_C (CR)"),
        ave = column("AVE")
      )
    ),
    htmt = list(
      title = "Heterotrait-monotrait ratio (HTMT)",
      note = say("Whether two constructs are really different. The closer to 1, the harder to tell apart. A dash means no finite value: indicators hardly correlate.",
                 "Apakah dua konstruk memang berbeda. Makin mendekati 1, makin sulit dibedakan. Tanda \u2013 berarti tak hingga: indikator nyaris tak berkorelasi."),
      columns = list(parameter = column(say("Construct pair", "Pasangan konstruk"), "text"),
                     estimate = column("HTMT"), lower = lower, upper = upper)
    ),
    fornell_larcker = list(
      title = "Fornell-Larcker criterion",
      note = say("Square root of AVE on the diagonal, construct correlations below. HTMT is more sensitive and should come first.",
                 "Akar AVE di diagonal, korelasi antarkonstruk di bawahnya. HTMT lebih peka dan sebaiknya diutamakan.")
    ),
    cross_loadings = list(
      title = "Cross loadings",
      note = say("Correlation of each indicator with every construct. An indicator should be highest on its own construct.",
                 "Korelasi setiap indikator dengan semua konstruk. Indikator seharusnya paling tinggi pada konstruknya sendiri.")
    )
  )
}

measurement_data <- function(result) {
  fit <- result$fit
  bootstrap <- result$bootstrap
  measured <- fit$model$measured
  groups <- parameter_groups(fit)
  interval <- function(group, prefix) {
    if (is.null(bootstrap)) return(data.frame(row.names = seq_along(measured$item)))
    stats::setNames(bootstrap$tables[[group]][c("lower", "upper")], paste0(prefix, c("_lower", "_upper")))
  }
  list(
    indicators = cbind(
      data.frame(indicator = measured$item, construct = rep(names(measured$block), lengths(measured$block)),
                 loading = unname(groups$loadings)),
      interval("loadings", "loading"), weight = unname(groups$weights),
      interval("weights", "weight"), vif = unname(indicator_vif(fit))
    ),
    reliability = data.frame(construct = as.character(rownames(fit$reliability)), fit$reliability, row.names = NULL),
    htmt = parameter_table(result, "htmt")[c("parameter", "estimate", if (!is.null(bootstrap)) c("lower", "upper"))],
    fornell_larcker = fornell_larcker(fit),
    cross_loadings = data.frame(indicator = fit$model$item, fit$cross_loadings, row.names = NULL, check.names = FALSE)
  )
}

measurement_statuses <- function(result) {
  fit <- result$fit
  bootstrap <- result$bootstrap
  measured <- fit$model$measured
  only <- function(status, kept) ifelse(rep(kept, lengths(measured$block)), status, "")
  groups <- parameter_groups(fit)
  quality <- fit$reliability
  formative <- measured$mode == "formative"
  uncertain <- if (is.null(bootstrap)) "" else ifelse(includes_zero(bootstrap$tables$weights), "warn", "")
  list(
    indicators = list(loading = only(loading_status(groups$loadings), is_scale(measured)),
                      weight = only(uncertain, formative), vif = only(vif_status(indicator_vif(fit)), formative)),
    reliability = list(rho_a = rho_status(quality[, "rho_a"], 1),
                       rho_c = rho_status(quality[, "rho_c"], RELIABILITY_REDUNDANT), ave = low_status(quality[, "ave"], AVE_GOOD)),
    htmt = list(estimate = htmt_status(groups$htmt, bootstrap$tables$htmt$upper %||% groups$htmt))
  )
}

measurement_module <- function() {
  module(
    "measurement", tables = measurement_tables, data = measurement_data, statuses = measurement_statuses,
    findings = function(result) {
      c(judge_loadings(result$fit), judge_reliability(result$fit), judge_htmt(result$fit, result$bootstrap),
        judge_formative(result$fit, result$bootstrap), judge_single_items(result$fit))
    }
  )
}
