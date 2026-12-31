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
  list(
    indicators = list(
      loading = only(loading_status(groups$loadings), per_item(is_scale(model))),
      vif = only(vif_status(outer_vif(fit$r, model)), per_item(model$mode == "formative"))
    ),
    reliability = list(
      alpha = low_status(quality[, "alpha"], RELIABILITY_GOOD), rho_a = rho_status(quality[, "rho_a"], 1),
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
    list(finding("bad", say("Fix the measurement model first", "Benahi model pengukuran lebih dahulu"), say(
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
      "These results show whether the data fit your model. The direction of the arrows comes from theory and study design, not from the computation.",
      "Hasil ini menunjukkan apakah data sesuai dengan model Anda. Arah panah berasal dari teori dan desain penelitian, bukan dari perhitungan."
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
    return(finding("bad", say("Inadmissible solution", "Solusi tidak admissible"), say(
      paste("Do not report these results: %s. With PLSc this often happens when two constructs are nearly the same, reliability is low,",
            "or the sample is small. Check the indicators, or report standard PLS-SEM and explain why."),
      paste("Hasil ini tidak boleh dilaporkan: %s. Pada PLSc hal ini sering terjadi bila dua konstruk hampir sama, reliabilitas rendah,",
            "atau sampel kecil. Periksa indikatornya, atau laporkan PLS-SEM standar dengan alasannya."),
      paste(reasons, collapse = "; ")
    )))
  }
  finding("ok", say("The solution is admissible", "Solusi admissible"), say(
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
      "%d dari %d sampel tidak konvergen atau tidak admissible. Makin banyak yang dibuang, makin tidak dapat dipercaya intervalnya.",
      as.integer(dropped), as.integer(bootstrap$samples)
    ))),
    if (improper) list(finding(status_of_share(improper), say("Some bootstrap samples are improper", "Sebagian bootstrap sample tidak wajar"), say(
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
    "Lebih dari separuh bootstrap sample tidak menghasilkan solusi yang admissible, jadi model ini terlalu tidak stabil untuk sampel Anda. Sederhanakan model atau tambah data."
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
    if (length(reversed)) list(finding("bad", say("Indicators that seem reverse-worded", "Indikator yang tampaknya reverse-worded"), say(
      "%s have negative loadings. If the wording is negative, reverse the scores in the data file (e.g. 1 becomes 5) and load it again.",
      "%s punya loading negatif. Bila kalimatnya memang negatif, balik skornya di file data (misalnya 1 menjadi 5), lalu muat ulang.",
      quote_list(reversed)
    ), "indicators")),
    if (length(weak)) list(finding("bad", say("Indicators that barely measure their construct", "Indikator yang hampir tidak mengukur konstruknya"), say(
      "%s have loadings below %s. Check the wording and the coding before you decide to drop them.",
      "%s punya loading di bawah %s. Periksa isi dan coding-nya sebelum memutuskan membuangnya.", quote_list(weak), low
    ), "indicators")),
    if (length(middle)) list(finding("warn", say("Some loadings are only moderate", "Ada loading yang kurang kuat"), say(
      "%s lie between %s and %s. Remove them only if AVE or reliability improves and the construct keeps its meaning.",
      "%s berada di antara %s dan %s. Hapus hanya bila AVE atau reliabilitas membaik dan makna konstruk tetap utuh.",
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
      "%s lie between %s and %s, which is acceptable only in exploratory research.",
      "%s berada di antara %s dan %s, yang hanya diterima pada exploratory research.",
      quote_list(low), number_text(RELIABILITY_POOR, 2), good
    ), "reliability")),
    if (length(high)) list(finding("warn", say("Reliability is suspiciously high", "Reliabilitas terlalu tinggi"), say(
      "%s exceed %s. The indicators may ask the same thing in different words.",
      "%s di atas %s. Indikatornya mungkin menanyakan hal yang sama dengan kata berbeda.",
      quote_list(high), number_text(RELIABILITY_REDUNDANT, 2)
    ), "reliability")),
    if (length(improper)) list(finding("warn", say("rho_A cannot be used", "rho_A tidak dapat dipakai"), say(
      "rho_A exceeds 1 for %s, which happens when indicators or relationships are weak. Standard PLS-SEM does not use rho_A, so the paths are not affected. Judge reliability by rho_C.",
      "rho_A di atas 1 pada %s, yang terjadi bila indikator atau hubungannya lemah. PLS-SEM standar tidak memakai rho_A, jadi jalurnya tidak terpengaruh. Nilai reliabilitas dengan rho_C.",
      quote_list(improper)
    ), "reliability")),
    if (length(poor_ave)) list(finding("warn", say("Convergent validity is not established", "Convergent validity belum terpenuhi"), say(
      "AVE is below %s for %s: the construct explains less than half of the variance of its indicators.",
      "AVE di bawah %s pada %s: konstruk menjelaskan kurang dari separuh varians indikatornya.",
      number_text(AVE_GOOD, 2), quote_list(poor_ave)
    ), "reliability"))
  )
  if (length(found)) return(found)
  list(finding("ok", say("Reliability and convergent validity are sufficient", "Reliabilitas dan convergent validity memadai"), say(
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
    if (any(uncertain)) list(finding("warn", say("Discriminant validity is uncertain", "Discriminant validity belum meyakinkan"), say(
      "For %s, HTMT is at least %s or its upper bound exceeds %s. That is acceptable only for conceptually similar constructs.",
      "Pada %s, HTMT paling sedikit %s atau batas atas intervalnya melewati %s. Ini hanya wajar bila konsepnya memang mirip.",
      quote_list(names(values)[uncertain]), strict, loose
    ), "htmt"))
  )
  if (length(found)) return(found)
  title <- say("Discriminant validity is sufficient", "Discriminant validity memadai")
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
    finding("ok", say("Formative indicators are not collinear", "Indikator formatif tidak collinear"), say(
      "All VIF values are below %d.", "Semua VIF di bawah %d.", VIF_IDEAL
    ), "indicators")
  } else {
    finding(status, say("Formative indicators overlap", "Indikator formatif saling tumpang tindih"), say(
      "%s have a VIF of %d or more, so their weights may change sign or become inflated.",
      "%s punya VIF %d atau lebih, sehingga weight-nya dapat berubah tanda atau membesar secara semu.",
      quote_list(items[vif >= VIF_IDEAL]), VIF_IDEAL
    ), "indicators")
  }
  unsure <- if (is.null(bootstrap)) character(0) else items[includes_zero(bootstrap$tables$weights[position, ])]
  c(
    list(collinearity),
    if (length(unsure)) list(finding("warn", say("Some formative weights are uncertain", "Sebagian weight formatif belum meyakinkan"), say(
      "The intervals of %s include zero. Do not drop them right away: keep them if the loading is %s or higher or the content matters.",
      "Interval weight %s memuat nol. Jangan langsung dihapus: pertahankan bila loading-nya %s atau lebih, atau bila isinya penting.",
      quote_list(unsure), number_text(LOADING_KEEP, 2)
    ), "indicators")),
    list(finding("info", say("Formative constructs", "Konstruk formatif"), say(
      "Do not judge formative constructs by alpha, AVE, or HTMT. Convergent validity needs a redundancy analysis, which this app does not offer yet.",
      "Jangan menilai konstruk formatif dengan alpha, AVE, atau HTMT. Convergent validity-nya perlu redundancy analysis, yang belum tersedia di aplikasi ini."
    )))
  )
}

judge_single_items <- function(fit) {
  single <- names(which(lengths(fit$model$block) == 1))
  if (!length(single)) return(list())
  list(finding("info", say("Single-item constructs", "Konstruk dengan satu indikator"), say(
    "%s have one indicator. Their reliability and validity cannot be tested, and a loading of 1 is not a sign of quality.",
    "%s hanya punya satu indikator. Reliabilitas dan validitasnya tidak dapat diuji, dan loading 1 bukan tanda mutu.", quote_list(single)
  )))
}

judge_inner_vif <- function(fit) {
  worst <- max(fit$vif, na.rm = TRUE)
  status <- vif_status(worst)
  if (status == "") {
    return(list(finding("ok", say("Predictors are not collinear", "Prediktor tidak collinear"), say(
      "All VIF values between predictors are below %d.", "Semua VIF antarprediktor di bawah %d.", VIF_IDEAL
    ), "paths")))
  }
  list(finding(status, say("Predictors are highly correlated", "Prediktor saling berkorelasi tinggi"), say(
    "The highest VIF is %s. Path coefficients may change sign or become inflated.",
    "VIF tertinggi %s. Path coefficient dapat berubah tanda atau membesar secara semu.", number_text(worst, 2)
  ), "paths"))
}

includes_zero <- function(table) table$lower <= 0 & table$upper >= 0

# Keputusan memakai interval, bukan nilai p, karena interval persentil tidak
# menganggap sebaran koefisien normal.
judge_paths <- function(bootstrap) {
  if (is.null(bootstrap)) {
    return(list(finding("info", say("Precision has not been tested", "Ketepatan belum diuji"), say(
      "Run bootstrapping to find out whether the path coefficients differ from zero.",
      "Jalankan bootstrapping untuk mengetahui apakah path coefficient berbeda dari nol."
    ), "paths")))
  }
  table <- bootstrap$tables$paths
  uncertain <- includes_zero(table)
  level <- percent_text(bootstrap$level)
  c(
    if (any(!uncertain)) list(finding("ok", say("Paths supported by the data", "Jalur yang didukung data"), say(
      "The %s confidence interval excludes zero: %s.", "Confidence interval %s tidak memuat nol: %s.",
      level, quote_list(table$parameter[!uncertain])
    ), "paths")),
    if (any(uncertain)) list(finding("info", say("Paths not supported by the data", "Jalur yang belum didukung data"), say(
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
    unsupported = say("not supported", "belum didukung data"),
    unclassified = say("supported; type unknown without a direct path", "didukung; jenisnya tidak dapat ditentukan tanpa jalur langsung"),
    full = say("indirect-only; the direct path is not supported", "indirect-only; jalur langsungnya belum didukung data"),
    complementary = say("complementary (partial)", "complementary (partial mediation)"),
    competitive = say("competitive (partial)", "competitive (partial mediation)")
  )
  unname(texts[types])
}

judge_mediation <- function(fit, bootstrap) {
  if (is.null(bootstrap) || !length(fit$model$routes)) return(list())
  types <- mediation_types(fit, bootstrap)
  supported <- types != "unsupported"
  if (!any(supported)) {
    return(list(finding("info", say("Mediation is not supported", "Mediasi belum didukung data"), say(
      "The intervals of all indirect effects include zero.", "Interval semua indirect effect memuat nol."
    ), "indirect")))
  }
  routes <- split(fit$model$index$labels$specific[supported], mediation_text(types[supported]))
  text <- paste0(names(routes), ": ", vapply(routes, quote_list, ""), ".")
  substr(text, 1, 1) <- toupper(substr(text, 1, 1))
  list(finding("info", say("Mediation supported by the data", "Mediasi yang didukung data"), paste(text, collapse = " "), "indirect"))
}

judge_effect_sizes <- function(fit) {
  f2 <- stats::setNames(fit$f2[fit$model$index$edges], fit$model$index$labels$paths)
  labels <- c(say("negligible", "sangat kecil"), say("small", "kecil"), say("medium", "sedang"), say("large", "besar"))
  category <- cut(f2, c(-Inf, F2_SMALL, F2_MEDIUM, F2_LARGE, Inf), labels, right = FALSE)
  groups <- split(names(f2), category, drop = TRUE)
  list(finding("info", say("Effect size of each path (f\u00b2)", "Effect size setiap jalur (f\u00b2)"), say(
    "By Cohen's guideline, %s. A path supported by the data may still be unimportant if its effect is small.",
    "Menurut pedoman Cohen, %s. Jalur yang didukung data belum tentu penting bila effect size-nya kecil.",
    paste0(names(groups), ": ", vapply(groups, quote_list, ""), collapse = "; ")
  ), "paths"))
}

# Galat ukur melemahkan koefisien PLS baku dan, bila prediktor berkorelasi,
# memindahkan pengaruh satu prediktor ke prediktor lain.
judge_attenuation <- function(fit) {
  several <- colSums(fit$model$inner) > 1
  if (fit$settings$consistent || !nrow(fit$reliability) || !any(several)) return(list())
  list(finding("info", say("Compare with PLSc", "Bandingkan dengan PLSc"), say(
    paste("Standard PLS-SEM does not correct for measurement error. When predictors are correlated, a path that is really zero can look supported.",
          "If your constructs are reflective, also run consistent PLS (PLSc) and report any difference in the conclusions."),
    paste("PLS-SEM standar tidak mengoreksi measurement error. Bila prediktor saling berkorelasi, jalur yang sebenarnya nol dapat tampak didukung data.",
          "Bila konstruk Anda reflektif, hitung juga dengan consistent PLS (PLSc) dan laporkan bila kesimpulannya berbeda.")
  )))
}

# Metode akar kuadrat terbalik (Kock & Hadaya, 2018) untuk uji dua sisi.
judge_sample <- function(fit, level) {
  constant <- stats::qnorm(1 - (1 - level) / 2) + stats::qnorm(POWER)
  detectable <- constant / sqrt(fit$n)
  small <- sum(abs(fit$paths[fit$model$index$edges]) < detectable)
  list(finding("info", say("Sample size", "Sample size"), paste0(
    say("As a rough guide, %d respondents have a %s chance (power) of detecting a coefficient of %s or more.",
        "Sebagai perkiraan kasar, %d responden punya peluang %s (power) untuk menemukan koefisien sebesar %s atau lebih.",
        fit$n, percent_text(POWER), number_text(detectable)),
    if (small) say(" %d path(s) in this model are smaller and easy to miss.", " Ada %d jalur yang lebih kecil dan mudah terlewat.", small),
    say(" Sample size is best decided before data collection.", " Sample size sebaiknya ditentukan sebelum pengumpulan data.")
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
    if (better > 0) say("low", "rendah") else say("weaker than linear regression", "lebih lemah daripada linear regression")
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
    hold = say("On hold", "Tahan dulu"), untested = say("Not tested yet", "Belum diuji"),
    unsupported = say("Not supported", "Belum didukung data"),
    positive = say("Supported, positive", "Didukung, arah positif"), negative = say("Supported, negative", "Didukung, arah negatif")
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
