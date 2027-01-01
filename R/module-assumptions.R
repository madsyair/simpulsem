# Modul asumsi: yang dapat diperiksa dari data, yang bukan syarat PLS-SEM, dan
# yang hanya dapat dijawab oleh desain penelitian.

common_method_warning <- function(vif) !anyNA(vif) && max(vif) >= VIF_COMMON_METHOD
bent_targets <- function(p) names(p)[!is.na(p) & p < LINEARITY_ALPHA]

assumption_row <- function(assumption, check, value, verdict, status = "") data.frame(assumption, check, value, verdict, status)

overlap_row <- function(assumption, check, vif) {
  status <- vif_status(vif)
  assumption_row(assumption, check, number_text(vif, 2), if (status == "") say("No problem found", "Tidak ada masalah") else say("Review", "Tinjau"), status)
}

method_row <- function(common) {
  warned <- common_method_warning(common)
  assumption <- say("Relationships do not come only from measuring everything the same way", "Hubungan tidak muncul hanya karena cara pengukurannya sama")
  if (anyNA(common)) {
    return(assumption_row(assumption, "Common method bias: full collinearity VIF", number_text(NA),
                          say("Too few respondents to check", "Responden terlalu sedikit untuk diperiksa")))
  }
  assumption_row(
    assumption,
    say("Common method bias: highest full collinearity VIF (%s)", "Common method bias: full collinearity VIF tertinggi (%s)", names(which.max(common))),
    number_text(max(common), 2),
    if (warned) say("Review", "Tinjau") else say("Below the guideline of %s", "Di bawah pedoman %s", number_text(VIF_COMMON_METHOD, 1)), if (warned) "warn" else ""
  )
}

linearity_row <- function(p, target) {
  verdict <- if (is.na(p[[target]])) {
    say("Cannot be tested", "Tidak dapat diuji")
  } else if (target %in% bent_targets(p)) {
    say("May be curved", "Mungkin melengkung")
  } else {
    say("No sign of a curve", "Tidak ada tanda melengkung")
  }
  assumption_row(
    say("Straight-line relationships", "Hubungan berbentuk garis lurus"),
    say("Adjusted p value of Ramsey RESET for \"%s\"; below %s may mean a curve",
        "P value Ramsey RESET (disesuaikan) untuk \"%s\"; di bawah %s berarti mungkin melengkung", target, number_text(LINEARITY_ALPHA, 2)),
    p_text(p[[target]]), verdict, if (target %in% bent_targets(p)) "warn" else ""
  )
}

assumption_rows <- function(fit, level) {
  p <- linearity_tests(fit)
  shape <- apply(fit$raw, 2, sample_shape)
  uneven <- sum(abs(shape["skewness", ]) > LARGE_SHAPE | shape["kurtosis", ] > LARGE_SHAPE, na.rm = TRUE)
  measured <- fit$model$measured
  formative <- measured$item[unlist(measured$block[measured$mode == "formative"])]
  design <- function(assumption, check) assumption_row(assumption, check, "\u2013", say("Cannot be tested here", "Tidak dapat diuji di sini"))
  rbind(
    assumption_row(say("Enough respondents", "Responden cukup"),
                   say("Smallest coefficient found with %s power", "Koefisien terkecil yang ditemukan dengan power %s", percent_text(POWER)),
                   number_text(detectable_path(fit$n, level)), say("Paths weaker than this are easily missed", "Jalur yang lebih lemah dari ini mudah terlewat")),
    overlap_row(say("Predictors do not overlap", "Prediktor tidak tumpang tindih"),
                say("Highest VIF between predictors", "VIF tertinggi antarprediktor"), max(fit$vif, na.rm = TRUE)),
    if (length(formative)) overlap_row(say("Formative indicators do not overlap", "Indikator formatif tidak tumpang tindih"),
                                       say("Highest VIF of formative indicators", "VIF tertinggi indikator formatif"), max(indicator_vif(fit)[formative])),
    method_row(full_collinearity(fit)),
    do.call(rbind, lapply(names(p), function(target) linearity_row(p, target))),
    assumption_row(say("Normally distributed answers", "Jawaban berdistribusi normal"),
                   say("Indicators with skewness or excess kurtosis beyond %d", "Indikator dengan skewness atau excess kurtosis melampaui %d", LARGE_SHAPE),
                   say("%d of %d", "%d dari %d", uneven, ncol(shape)), say("Not required by PLS-SEM", "Bukan syarat PLS-SEM")),
    design(say("Independent respondents", "Responden saling bebas"), say("Known only from how the data were collected", "Hanya diketahui dari cara pengumpulan data")),
    design(say("No important predictor is missing", "Tidak ada prediktor penting yang terlewat"),
           say("Known only from theory and earlier studies", "Hanya diketahui dari teori dan penelitian terdahulu"))
  )
}

judge_assumptions <- function(fit) {
  common <- full_collinearity(fit)
  p <- linearity_tests(fit)
  bent <- bent_targets(p)
  found <- c(
    if (common_method_warning(common)) list(finding("warn", say("Possible common method bias", "Kemungkinan common method bias"), say(
      paste("The highest full collinearity VIF is %s (\"%s\"), at or above the guideline of %s. The constructs may be related partly because they were measured",
            "in the same way, or because two of them are nearly the same. Strong real relationships (R-square around 0.70 or more) raise this VIF too.",
            "Check how the data were collected and compare the questions."),
      paste("Full collinearity VIF tertinggi %s (\"%s\"), mencapai pedoman %s. Hubungan antarkonstruk mungkin sebagian muncul karena diukur",
            "dengan cara yang sama, atau karena dua konstruk hampir sama. Hubungan yang memang kuat (R-square sekitar 0,70 atau lebih) juga menaikkan VIF ini.",
            "Periksa cara pengumpulan datanya dan bandingkan pertanyaannya."),
      number_text(max(common), 2), names(which.max(common)), number_text(VIF_COMMON_METHOD, 1)
    ), "assumptions")),
    if (length(bent)) list(finding("warn", say("Some relationships may be curved", "Sebagian hubungan mungkin melengkung"), say(
      paste("The relationships leading to %s are not well described by straight lines. Click a path and add a quadratic effect to see which one bends.",
            "About 1 in 20 models with only straight lines also gives this signal, and very uneven answers in a large sample give it more often."),
      paste("Hubungan menuju %s kurang cocok digambarkan dengan garis lurus. Klik jalurnya dan tambahkan quadratic effect untuk melihat mana yang melengkung.",
            "Sekitar 1 dari 20 model yang semuanya lurus juga memberi tanda ini, dan jawaban yang sangat timpang pada sampel besar lebih sering memunculkannya."),
      quote_list(bent)
    ), "assumptions"))
  )
  if (length(found)) return(found)
  # Yang tidak dapat diuji tidak boleh ikut dinyatakan bersih.
  clean <- c(
    if (!anyNA(common)) say("No sign of common method bias was found; that is not proof that it is absent, because moderate bias often stays below the guideline.",
                            "Tidak ditemukan tanda common method bias; ini bukan bukti bahwa bias itu tidak ada, karena bias yang sedang sering tetap di bawah pedoman."),
    if (any(!is.na(p))) say("No sign of curved relationships was found for %s.",
                            "Tidak ditemukan tanda hubungan yang melengkung untuk %s.", quote_list(names(p)[!is.na(p)])),
    if (anyNA(common)) say("There are too few respondents to check common method bias.", "Responden terlalu sedikit untuk memeriksa common method bias."),
    if (anyNA(p)) say("Straight-line relationships could not be tested for %s.", "Bentuk garis lurus tidak dapat diuji untuk %s.", quote_list(names(p)[is.na(p)])),
    say("Whether respondents are independent and no important predictor is missing depends on your study design.",
        "Apakah responden saling bebas dan tidak ada prediktor penting yang terlewat bergantung pada desain penelitian Anda.")
  )
  list(finding("info", say("Assumptions checked", "Asumsi sudah diperiksa"), paste(clean, collapse = " "), "assumptions"))
}

assumption_tables <- function() {
  list(assumptions = list(
    title = say("Assumption checks", "Pemeriksaan asumsi"),
    note = say("What the data can show, what PLS-SEM does not require, and what only your study design can answer.",
               "Yang dapat ditunjukkan data, yang bukan syarat PLS-SEM, dan yang hanya dapat dijawab desain penelitian Anda."),
    columns = list(assumption = column(say("Assumption", "Asumsi"), "text"), check = column(say("Check", "Pemeriksaan"), "text"),
                   value = column(say("Result", "Hasil"), "text"), verdict = column(say("Meaning", "Arti"), "text"))
  ))
}

assumptions_module <- function() {
  rows <- function(result) assumption_rows(result$fit, result$level %||% 0.95)
  module(
    "assumptions", stage = "solution",
    tables = assumption_tables,
    data = function(result) if (is_usable(result$fit)) list(assumptions = rows(result)[c("assumption", "check", "value", "verdict")]),
    statuses = function(result) if (is_usable(result$fit)) list(assumptions = list(value = rows(result)$status)),
    findings = function(result) if (is_usable(result$fit)) judge_assumptions(result$fit) else list(),
    needs = "scores"
  )
}
