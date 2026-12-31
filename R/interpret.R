# Ambang evaluasi. Sumber: Cohen (1988), Hair dkk. (2019, 2022), Henseler dkk.
# (2015), Kock dan Hadaya (2018), Shmueli dkk. (2019), Zhao dkk. (2010).
# Ambang adalah pedoman, bukan hukum. Kalimat penilaian selalu dibentuk dari
# konstanta ini supaya angka dan teks tidak pernah berbeda.
LOADING_GOOD <- 0.708
LOADING_WEAK <- 0.4
LOADING_KEEP <- 0.5
RELIABILITY_GOOD <- 0.7
RELIABILITY_POOR <- 0.6
RELIABILITY_REDUNDANT <- 0.95
AVE_GOOD <- 0.5
HTMT_STRICT <- 0.85
HTMT_LOOSE <- 0.9
VIF_IDEAL <- 3
VIF_LIMIT <- 5
F2_SMALL <- 0.02
F2_MEDIUM <- 0.15
F2_LARGE <- 0.35
SRMR_GUIDE <- 0.08
MISSING_SHARE <- 0.05
BAD_DRAW_SHARE <- 0.05
FLIP_SHARE <- 0.05
RECOMMENDED_SAMPLES <- 5000
POWER <- 0.8

# Status satu nilai: "" (tidak perlu ditinjau), "warn", atau "bad". Kalimat
# temuan dan tanda di sel tabel memakai fungsi yang sama, jadi tidak berbeda.
low_status <- function(x, good, poor = -Inf) {
  ifelse(is.na(x) | x >= good, "", ifelse(x < poor, "bad", "warn"))
}
loading_status <- function(x) low_status(x, LOADING_GOOD, LOADING_WEAK)
rho_status <- function(x, limit) {
  status <- low_status(x, RELIABILITY_GOOD, RELIABILITY_POOR)
  ifelse(!is.na(x) & x > limit, "warn", status)
}
vif_status <- function(x) ifelse(is.na(x) | x < VIF_IDEAL, "", ifelse(x >= VIF_LIMIT, "bad", "warn"))
htmt_status <- function(x, upper = x) {
  ifelse(x >= HTMT_LOOSE, "bad", ifelse(x >= HTMT_STRICT | upper >= HTMT_LOOSE, "warn", ""))
}

# Status setiap sel yang dinilai, per tabel dan kolom (lihat result_tables()).
cell_statuses <- function(fit, bootstrap = NULL) {
  model <- fit$model
  only <- function(status, kept) ifelse(kept, status, "")
  per_item <- function(x) rep(x, lengths(model$block))
  groups <- parameter_groups(fit)
  quality <- fit$reliability
  uncertain <- if (is.null(bootstrap)) "" else ifelse(includes_zero(bootstrap$tables$weights), "warn", "")
  list(
    indicators = list(
      loading = only(loading_status(groups$loadings), per_item(is_scale(model))),
      weight = only(uncertain, per_item(model$mode == "formative")),
      vif = only(vif_status(outer_vif(fit$r, model)), per_item(model$mode == "formative"))
    ),
    reliability = list(
      rho_a = rho_status(quality[, "rho_a"], 1),
      rho_c = rho_status(quality[, "rho_c"], RELIABILITY_REDUNDANT), ave = low_status(quality[, "ave"], AVE_GOOD)
    ),
    htmt = list(estimate = htmt_status(groups$htmt, bootstrap$tables$htmt$upper %||% groups$htmt)),
    paths = list(vif = vif_status(fit$vif[model$index$edges]))
  )
}

# Konstruk reflektif dengan dua indikator atau lebih.
is_scale <- function(model) model$mode == "reflective" & lengths(model$block) > 1

finding <- function(status, title, text, table = NULL) {
  list(status = status, title = title, text = text, table = table)
}

#' Menilai hasil dalam bahasa sehari-hari
#'
#' Penilaian mengikuti urutan baku: sah tidaknya solusi, model pengukuran,
#' lalu model struktural. Bila pengukuran bermasalah, hasil struktural tidak
#' pernah dinyatakan memadai. Penilaian ini membantu membaca hasil, tetapi
#' tidak menggantikan pertimbangan teori. Bahasanya mengikuti [set_language()].
#'
#' @param fit Hasil [estimate_pls()].
#' @param bootstrap Hasil [bootstrap_pls()] atau `NULL`.
#' @param prediction Hasil [predict_pls()] atau `NULL`.
#' @param level Tingkat kepercayaan untuk menilai ukuran sampel.
#' @return Daftar temuan berisi `status` (`"ok"`, `"warn"`, `"bad"`, atau
#'   `"info"`), `title`, `text`, `table` (tabel yang terkait), dan `stage`
#'   (`"solution"`, `"measurement"`, `"structural"`, atau `"limits"`).
#' @examples
#' contoh <- example_survey(100)
#' interpret_pls(estimate_pls(contoh$data, contoh$model))[[1]]
#' @export
interpret_pls <- function(fit, bootstrap = NULL, prediction = NULL, level = 0.95) {
  solution <- judge_solution(fit)
  if (solution$status == "bad") return(in_stage("solution", list(solution)))

  measurement <- c(judge_loadings(fit), judge_reliability(fit), judge_htmt(fit, bootstrap),
                   judge_formative(fit, bootstrap), judge_single_items(fit))
  measured <- !any(vapply(measurement, function(f) f$status == "bad", NA))
  # Jalur dan mediasi hanya dinilai bila pengukuran dan prediktornya layak.
  sound <- measured && !any(cell_statuses(fit)$paths$vif == "bad")
  blocker <- if (!measured) {
    list(finding("bad", say("Fix the measurement model first", "Perbaiki model pengukuran lebih dahulu"), say(
      "The measurement model has serious problems, so the numbers in this stage should not be interpreted yet.",
      "Ada masalah berat pada model pengukuran, jadi angka di tahap ini belum layak ditafsirkan."
    )))
  }
  c(
    in_stage("solution", c(list(solution), judge_missing(fit), judge_draws(bootstrap), judge_flips(bootstrap))),
    in_stage("measurement", measurement),
    in_stage("structural", c(
      blocker, judge_inner_vif(fit), if (sound) c(judge_paths(bootstrap), judge_mediation(fit, bootstrap)),
      judge_effect_sizes(fit), judge_attenuation(fit), judge_sample(fit, level), judge_prediction(fit, prediction)
    )),
    in_stage("limits", list(finding("info", say("Association, not proof of causation", "Hubungan, bukan bukti sebab-akibat"), say(
      "These results show whether the data fit your model. The direction of the paths comes from theory and study design, not from the computation.",
      "Hasil ini menunjukkan apakah data sesuai dengan model Anda. Arah jalur berasal dari teori dan desain penelitian, bukan dari perhitungan."
    ))))
  )
}

in_stage <- function(stage, findings) lapply(findings, function(f) c(f, list(stage = stage)))

judge_solution <- function(fit) {
  if (!fit$converged) {
    return(finding("bad", say("The algorithm did not converge", "Algoritma tidak konvergen"), say(
      "Do not interpret these results. Look for nearly identical indicators or a sample that is too small.",
      "Hasil ini tidak boleh ditafsirkan. Periksa indikator yang hampir sama atau sampel yang terlalu kecil."
    )))
  }
  reasons <- inadmissible_reasons(fit)
  if (length(reasons)) {
    return(finding("bad", say("The solution is inadmissible", "Solusi tidak layak (inadmissible)"), say(
      paste("Do not report these results: %s. With PLSc this often happens when two constructs are nearly the same, reliability is low,",
            "or the sample is small. Check the indicators, or report standard PLS-SEM and explain why."),
      paste("Hasil ini tidak boleh dilaporkan: %s. Pada PLSc hal ini sering terjadi bila dua konstruk hampir sama, reliabilitas rendah,",
            "atau sampel kecil. Periksa indikatornya, atau laporkan PLS-SEM standar dengan alasannya."),
      paste(reasons, collapse = "; ")
    )))
  }
  finding("ok", say("The solution is admissible", "Solusi layak (admissible)"), say(
    "The algorithm converged after %d iterations and every estimate is within its possible range.",
    "Algoritma konvergen setelah %d iterasi dan semua estimasi berada dalam rentang yang mungkin.", as.integer(fit$iterations)
  ))
}

judge_missing <- function(fit) {
  sample <- fit$sample
  if (fit$settings$missing == "casewise") {
    lost <- sample$n_total - sample$n_used
    if (lost <= MISSING_SHARE * sample$n_total) return(list())
    return(list(finding("warn", say("Many respondents were removed", "Banyak responden terbuang"), say(
      "Casewise deletion removed %d of %d respondents. If they differ from the others, the results are biased. Compare with mean replacement.",
      "Casewise deletion membuang %d dari %d responden. Bila mereka berbeda dari yang lain, hasilnya bias. Bandingkan dengan mean replacement.",
      lost, sample$n_total
    ))))
  }
  share <- fit$sample$missing_share
  high <- share[share > MISSING_SHARE]
  if (!length(high)) return(list())
  list(finding("warn", say("Many missing values", "Banyak missing value"), say(
    "More than %s of the answers are missing for %s. Mean replacement shrinks variances and relationships. Compare with casewise deletion.",
    "Lebih dari %s jawaban kosong pada %s. Mean replacement mengecilkan varians dan hubungan. Bandingkan dengan casewise deletion.",
    percent_text(MISSING_SHARE), quote_list(names(high))
  )))
}

judge_draws <- function(bootstrap) {
  dropped <- if (is.null(bootstrap)) 0 else bootstrap$failed + bootstrap$inadmissible
  improper <- bootstrap$improper %||% 0
  status_of_share <- function(count) if (count > BAD_DRAW_SHARE * bootstrap$samples) "warn" else "info"
  c(
    if (dropped) list(finding(status_of_share(dropped), say("Some bootstrap samples were dropped", "Sebagian bootstrap sample dibuang"), say(
      "%d of %d samples did not converge or were inadmissible. The more are dropped, the less you can trust the intervals.",
      "%d dari %d sampel tidak konvergen atau tidak layak (inadmissible). Makin banyak yang dibuang, makin tidak dapat dipercaya intervalnya.",
      as.integer(dropped), as.integer(bootstrap$samples)
    ))),
    if (improper) list(finding(status_of_share(improper), say("Some bootstrap samples are improper", "Sebagian bootstrap sample janggal (improper)"), say(
      "In %d of %d samples a loading or rho_A exceeds 1. They are kept, because dropping them would make the intervals too narrow.",
      "Pada %d dari %d sampel ada loading atau rho_A di atas 1. Sampel itu tetap dipakai, karena membuangnya membuat interval terlalu sempit.",
      as.integer(improper), as.integer(bootstrap$samples)
    )))
  )
}

judge_flips <- function(bootstrap) {
  flips <- bootstrap$flips[bootstrap$flips > FLIP_SHARE]
  if (!length(flips)) return(list())
  list(finding("warn", say("The direction of some constructs is unstable", "Arah sebagian konstruk tidak stabil"), say(
    paste("The scores of %s change direction in more than %s of the bootstrap samples, which widens the intervals of their paths.",
          "Their indicators may run in opposite directions or have little to do with the rest of the model."),
    paste("Skor %s berbalik arah pada lebih dari %s bootstrap sample, sehingga interval jalurnya melebar.",
          "Indikatornya mungkin berlawanan arah atau hampir tidak berkaitan dengan bagian lain dari model."),
    quote_list(names(flips)), percent_text(FLIP_SHARE)
  ), "paths"))
}

# Dipakai analysis_result() bila bootstrap diminta tetapi tidak dapat diringkas.
failed_bootstrap <- function() {
  finding("bad", say("Confidence intervals are not available", "Confidence interval tidak tersedia"), say(
    "More than half of the bootstrap samples gave no admissible solution, so this model is too unstable for your sample. Simplify it or collect more data.",
    paste("Lebih dari separuh bootstrap sample tidak menghasilkan solusi yang layak (admissible), jadi model ini terlalu tidak stabil",
          "untuk sampel Anda. Sederhanakan model atau tambah data.")
  ))
}

judge_loadings <- function(fit) {
  model <- fit$model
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
  high <- rownames(table)[table[, "rho_c"] > RELIABILITY_REDUNDANT]
  improper <- rownames(table)[table[, "rho_a"] > 1]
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
  severe <- status == "bad"
  uncertain <- status == "warn"
  strict <- number_text(HTMT_STRICT, 2)
  loose <- number_text(HTMT_LOOSE, 2)
  found <- c(
    if (any(severe)) list(finding("bad", say("Some constructs are hard to tell apart", "Ada konstruk yang sulit dibedakan"), say(
      "HTMT is %s or higher for %s. Respondents may see them as the same thing.",
      "HTMT %s atau lebih pada %s. Responden mungkin menganggap keduanya hal yang sama.",
      loose, quote_list(names(values)[severe])
    ), "htmt")),
    if (any(uncertain)) list(finding("warn", say("Discriminant validity is uncertain", "Validitas diskriminan belum meyakinkan"), say(
      "For %s, HTMT is %s or higher, or its upper bound reaches %s. That is acceptable only for conceptually similar constructs.",
      "Pada %s, HTMT %s atau lebih, atau batas atas intervalnya mencapai %s. Ini hanya wajar bila konsepnya memang mirip.",
      quote_list(names(values)[uncertain]), strict, loose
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
  model <- fit$model
  formative <- which(model$mode == "formative")
  if (!length(formative)) return(list())
  position <- unlist(model$block[formative])
  items <- model$item[position]
  vif <- outer_vif(fit$r, model)[position]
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
  c(
    list(collinearity),
    if (length(unsure)) list(finding("warn", say("Some formative weights are uncertain", "Sebagian weight formatif belum meyakinkan"), say(
      "The weight intervals of %s include zero. Do not drop them right away: keep them if the loading is %s or higher or the content matters.",
      "Interval weight %s memuat nol. Jangan langsung dihapus: pertahankan bila loading-nya %s atau lebih, atau bila isinya penting.",
      quote_list(unsure), number_text(LOADING_KEEP, 2)
    ), "indicators")),
    list(finding("info", say("Formative constructs", "Konstruk formatif"), say(
      "Do not judge formative constructs by alpha, AVE, or HTMT. Convergent validity needs a redundancy analysis, which this app does not offer yet.",
      "Jangan menilai konstruk formatif dengan alpha, AVE, atau HTMT. Validitas konvergennya perlu redundancy analysis, yang belum tersedia di aplikasi ini."
    )))
  )
}

judge_single_items <- function(fit) {
  single <- names(which(lengths(fit$model$block) == 1))
  if (!length(single)) return(list())
  list(finding("info", say("Single-item constructs", "Konstruk dengan satu indikator"), say(
    "Constructs with one indicator: %s. Their reliability and validity cannot be tested, and a loading of 1 is not a sign of quality.",
    "Konstruk dengan satu indikator: %s. Reliabilitas dan validitasnya tidak dapat diuji, dan loading 1 bukan tanda mutu.", quote_list(single)
  )))
}

judge_inner_vif <- function(fit) {
  worst <- max(fit$vif, na.rm = TRUE)
  status <- vif_status(worst)
  if (status == "") {
    return(list(finding("ok", say("Predictors are not collinear", "Tidak ada multikolinearitas antarprediktor"), say(
      "All VIF values between predictors are below %d.", "Semua VIF antarprediktor di bawah %d.", VIF_IDEAL
    ), "paths")))
  }
  list(finding(status, say("Predictors are collinear", "Ada multikolinearitas antarprediktor"), say(
    "The highest VIF is %s. Path coefficients may change sign or become too large.",
    "VIF tertinggi %s. Koefisien jalur dapat berubah tanda atau menjadi terlalu besar.", number_text(worst, 2)
  ), "paths"))
}

includes_zero <- function(table) table$lower <= 0 & table$upper >= 0

# Keputusan memakai interval, bukan nilai p, karena interval persentil tidak
# menganggap sebaran koefisien normal.
judge_paths <- function(bootstrap) {
  if (is.null(bootstrap)) {
    return(list(finding("info", say("Significance has not been tested", "Signifikansi belum diuji"), say(
      "Run bootstrapping to find out whether the path coefficients differ from zero.",
      "Jalankan bootstrapping untuk mengetahui apakah koefisien jalur berbeda dari nol."
    ), "paths")))
  }
  table <- bootstrap$tables$paths
  uncertain <- includes_zero(table)
  level <- percent_text(bootstrap$level)
  c(
    if (any(!uncertain)) list(finding("ok", say("Significant paths", "Jalur yang signifikan"), say(
      "The %s confidence interval excludes zero: %s.", "Confidence interval %s tidak memuat nol: %s.",
      level, quote_list(table$parameter[!uncertain])
    ), "paths")),
    if (any(uncertain)) list(finding("info", say("Paths that are not significant", "Jalur yang tidak signifikan"), say(
      "The %s confidence interval includes zero: %s. This is a legitimate result to report, and it is not proof that the relationship is zero.",
      "Confidence interval %s memuat nol: %s. Ini hasil yang sah untuk dilaporkan, dan bukan bukti bahwa hubungannya nol.",
      level, quote_list(table$parameter[uncertain])
    ), "paths"))
  )
}

# Jenis mediasi menurut Zhao, Lynch, dan Chen (2010), sebagai kode.
mediation_types <- function(fit, bootstrap) {
  model <- fit$model
  indirect <- bootstrap$tables$specific
  paths <- bootstrap$tables$paths
  vapply(seq_along(model$routes), function(k) {
    route <- model$routes[[k]]
    direct <- match(path_label(route[1], route[length(route)]), paths$parameter)
    if (includes_zero(indirect[k, ])) return("unsupported")
    if (is.na(direct)) return("unclassified")
    if (includes_zero(paths[direct, ])) return("full")
    if (sign(paths$estimate[direct]) == sign(indirect$estimate[k])) "complementary" else "competitive"
  }, "")
}

mediation_text <- function(types) {
  texts <- c(
    unsupported = say("not significant", "tidak signifikan"),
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
  supported <- types != "unsupported"
  if (!any(supported)) {
    return(list(finding("info", say("No significant mediation", "Tidak ada mediasi yang signifikan"), say(
      "The intervals of all indirect effects include zero.", "Interval semua indirect effect memuat nol."
    ), "indirect")))
  }
  routes <- split(fit$model$index$labels$specific[supported], mediation_text(types[supported]))
  text <- paste0(names(routes), ": ", vapply(routes, quote_list, ""), ".")
  substr(text, 1, 1) <- toupper(substr(text, 1, 1))
  list(finding("info", say("Significant mediation", "Mediasi yang signifikan"), paste(text, collapse = " "), "indirect"))
}

judge_effect_sizes <- function(fit) {
  f2 <- stats::setNames(fit$f2[fit$model$index$edges], fit$model$index$labels$paths)
  labels <- c(say("negligible", "sangat kecil"), say("small", "kecil"), say("medium", "sedang"), say("large", "besar"))
  category <- cut(f2, c(-Inf, F2_SMALL, F2_MEDIUM, F2_LARGE, Inf), labels, right = FALSE)
  groups <- split(names(f2), category, drop = TRUE)
  list(finding("info", say("Effect size of each path (f\u00b2)", "Effect size setiap jalur (f\u00b2)"), say(
    "By Cohen's guideline, %s. A significant path may still be unimportant if its effect is small.",
    "Menurut pedoman Cohen, %s. Jalur yang signifikan belum tentu penting bila effect size-nya kecil.",
    paste0(names(groups), ": ", vapply(groups, quote_list, ""), collapse = "; ")
  ), "paths"))
}

# Galat ukur melemahkan koefisien PLS baku dan, bila prediktor berkorelasi,
# memindahkan pengaruh satu prediktor ke prediktor lain.
judge_attenuation <- function(fit) {
  several <- colSums(fit$model$inner) > 1
  if (fit$settings$consistent || !nrow(fit$reliability) || !any(several)) return(list())
  list(finding("info", say("Compare with PLSc", "Bandingkan dengan PLSc"), say(
    paste("Standard PLS-SEM does not correct for measurement error. When predictors are correlated, a path that is really zero can look significant.",
          "If your constructs are reflective, also run consistent PLS (PLSc) and report any difference in the conclusions."),
    paste("PLS-SEM standar tidak mengoreksi measurement error. Bila prediktor saling berkorelasi, jalur yang sebenarnya nol dapat tampak signifikan.",
          "Bila konstruk Anda reflektif, hitung juga dengan consistent PLS (PLSc) dan laporkan bila kesimpulannya berbeda.")
  )))
}

# Metode akar kuadrat terbalik (Kock & Hadaya, 2018) untuk uji dua sisi.
judge_sample <- function(fit, level) {
  constant <- stats::qnorm(1 - (1 - level) / 2) + stats::qnorm(POWER)
  detectable <- constant / sqrt(fit$n)
  small <- sum(abs(fit$paths[fit$model$index$edges]) < detectable)
  list(finding("info", say("Sample size", "Ukuran sampel"), paste0(
    say("As a rough guide, %d respondents have a %s chance (power) of detecting a coefficient of %s or more.",
        "Sebagai perkiraan kasar, %d responden punya peluang %s (power) untuk menemukan koefisien sebesar %s atau lebih.",
        fit$n, percent_text(POWER), number_text(detectable)),
    if (small) say(" Paths in this model below that size, and so easy to miss: %d.",
                   " Jalur di model ini yang lebih kecil dari itu, sehingga mudah terlewat: %d.", small),
    say(" Sample size is best decided before data collection.", " Ukuran sampel sebaiknya ditentukan sebelum pengumpulan data.")
  )))
}

# Aturan Shmueli dkk. (2019), dinilai per konstruk endogen.
judge_prediction <- function(fit, prediction) {
  if (is.null(prediction)) {
    return(list(finding("info", say("PLSpredict is not available", "PLSpredict tidak tersedia"), say(
      "Prediction was not run, or it failed in one of the folds, which happens with small samples.",
      "Prediksi tidak dijalankan, atau gagal di salah satu fold, yang dapat terjadi pada sampel kecil."
    ))))
  }
  blocks <- split(prediction, factor(prediction$construct, unique(prediction$construct)))
  none <- vapply(blocks, function(rows) all(rows$q2_predict <= 0), NA)
  verdicts <- vapply(blocks, function(rows) {
    if (all(rows$q2_predict <= 0)) return(say("none", "tidak ada"))
    better <- mean(rows$q2_predict > 0 & rows$rmse_pls < rows$rmse_lm)
    if (better == 1) return(say("high", "tinggi"))
    if (better >= 0.5) return(say("medium", "sedang"))
    if (better > 0) say("low", "rendah") else say("weaker than linear regression", "lebih lemah daripada regresi linear")
  }, "")
  ranges <- vapply(blocks, function(rows) {
    paste(unique(number_text(range(rows$q2_predict), 2)), collapse = say(" to ", " sampai "))
  }, "")
  list(finding(if (all(none)) "warn" else "info", say("Predictive power (PLSpredict)", "Predictive power (PLSpredict)"), say(
    "%s. The rating uses RMSE and counts only indicators with Q\u00b2predict above zero.",
    "%s. Penilaian memakai RMSE dan hanya menghitung indikator dengan Q\u00b2predict di atas nol.",
    paste0("\"", names(verdicts), "\": ", verdicts, " (Q\u00b2predict ", ranges, ")", collapse = "; ")
  ), "prediction"))
}

# Jawaban singkat untuk setiap jalur. Bila pengukuran bermasalah berat,
# jawaban ditahan.
path_answers <- function(fit, bootstrap, findings) {
  blocked <- any(vapply(findings, function(f) f$status == "bad", NA))
  index <- fit$model$index
  estimate <- fit$paths[index$edges]
  code <- if (blocked) {
    "hold"
  } else if (is.null(bootstrap)) {
    "untested"
  } else {
    ifelse(includes_zero(bootstrap$tables$paths), "unsupported", ifelse(estimate > 0, "positive", "negative"))
  }
  texts <- c(
    hold = say("No conclusion yet", "Belum dapat disimpulkan"), untested = say("Not tested yet", "Belum diuji"),
    unsupported = say("Not significant", "Tidak signifikan"),
    positive = say("Significant, positive", "Signifikan, positif"), negative = say("Significant, negative", "Signifikan, negatif")
  )
  table <- data.frame(path = index$labels$paths, estimate = estimate, code = code, verdict = unname(texts[code]))
  if (!is.null(bootstrap)) table <- cbind(table, bootstrap$tables$paths[c("lower", "upper")])
  table
}

# Contoh kalimat untuk laporan penelitian, hanya bila hasilnya layak dibaca.
example_sentences <- function(fit, bootstrap, answers) {
  if (is.null(bootstrap) || any(answers$code == "hold")) return(character(0))
  names <- fit$model$constructs
  edges <- fit$model$index$edges
  numbers <- say("(\u03b2 = %s, %s CI [%s, %s], f\u00b2 = %s)", "(\u03b2 = %s; %s CI [%s; %s]; f\u00b2 = %s)",
                 number_text(answers$estimate), percent_text(bootstrap$level),
                 number_text(answers$lower), number_text(answers$upper), number_text(fit$f2[edges]))
  relation <- c(
    unsupported = say("There was not enough evidence that %s is related to %s %s.",
                      "Tidak ditemukan bukti yang cukup bahwa %s berhubungan dengan %s %s."),
    positive = say("%s was positively related to %s %s.", "%s berhubungan positif dengan %s %s."),
    negative = say("%s was negatively related to %s %s.", "%s berhubungan negatif dengan %s %s.")
  )[answers$code]
  unname(sprintf(relation, names[edges[, 1]], names[edges[, 2]], numbers))
}
