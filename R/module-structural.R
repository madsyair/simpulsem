# Modul struktural: jalur, R-square, effect size, dan model fit.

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
    "VIF tertinggi %s. Path coefficient dapat berubah tanda atau menjadi terlalu besar.", number_text(worst, 2)
  ), "paths"))
}

# Keputusan memakai interval, bukan nilai p, karena interval persentil tidak
# menganggap sebaran koefisien normal.
judge_paths <- function(bootstrap) {
  if (is.null(bootstrap)) {
    return(list(finding("info", say("Significance has not been tested", "Signifikansi belum diuji"), say(
      "Run bootstrapping to find out whether the path coefficients differ from zero.",
      "Jalankan bootstrapping untuk mengetahui apakah path coefficient berbeda dari nol."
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

judge_effect_sizes <- function(fit) {
  f2 <- stats::setNames(fit$f2[fit$model$index$edges], fit$model$index$labels$paths)
  labels <- c(say("negligible", "sangat kecil"), say("small", "kecil"), say("medium", "sedang"), say("large", "besar"))
  limits <- matrix(c(F2_SMALL, F2_MEDIUM, F2_LARGE), length(f2), 3, byrow = TRUE)
  interaction <- fit$model$index$edges[, 1] > length(fit$model$constructs)
  limits[interaction, ] <- rep(F2_INTERACTION, each = sum(interaction))
  category <- factor(labels[1 + rowSums(f2 >= limits)], labels)
  groups <- split(names(f2), category, drop = TRUE)
  list(finding("info", say("Effect size of each path (f\u00b2)", "Effect size setiap jalur (f\u00b2)"), say(
    "By Cohen's guideline%s, %s. A significant path may still be unimportant if its effect is small.",
    "Menurut pedoman Cohen%s, %s. Jalur yang signifikan belum tentu penting bila effect size-nya kecil.",
    if (any(interaction)) say(" (Kenny's for interactions)", " (Kenny untuk interaksi)") else "",
    paste0(names(groups), ": ", vapply(groups, quote_list, ""), collapse = "; ")
  ), "paths"))
}

# Galat ukur melemahkan koefisien PLS baku dan, bila prediktor berkorelasi,
# memindahkan pengaruh satu prediktor ke prediktor lain.
judge_attenuation <- function(fit) {
  correlated <- nrow(fit$reliability) && any(colSums(fit$model$structure) > 1)
  if (!inherits(fit, "pls_fit") || is_corrected(fit) || !correlated) return(list())
  list(finding("info", say("Compare with PLSc", "Bandingkan dengan PLSc"), say(
    paste("Standard PLS-SEM does not correct for measurement error. When predictors are correlated, a path that is really zero can look significant.",
          "If your constructs are reflective, also run consistent PLS (PLSc) and report any difference in the conclusions."),
    paste("PLS-SEM standar tidak mengoreksi measurement error. Bila prediktor saling berkorelasi, jalur yang sebenarnya nol dapat tampak signifikan.",
          "Bila konstruk Anda reflektif, hitung juga dengan consistent PLS (PLSc) dan laporkan bila kesimpulannya berbeda.")
  )))
}

judge_sample <- function(fit, level) {
  detectable <- detectable_path(fit$n, level)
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

structural_tables <- function() {
  construct <- construct_column()
  parameter <- parameter_columns()
  list(
    paths = list(
      title = "Path coefficients",
      note = say(
        paste("If both bounds are on the same side of zero, the relationship is significant.",
              "The p value uses a t approximation and may differ slightly; decisions here use the interval."),
        paste("Bila batas bawah dan batas atas berada di sisi yang sama dari nol, hubungan itu signifikan.",
              "p value memakai pendekatan t dan dapat sedikit berbeda; keputusan aplikasi memakai interval.")
      ),
      columns = c(
        list(from = column(say("From", "Dari"), "text"), to = column(say("To", "Ke"), "text"), estimate = column(say("Coefficient", "Koefisien"))),
        interval_columns(), list(f2 = column("f\u00b2"), vif = column("VIF"))
      )
    ),
    r2 = list(
      title = "R-square",
      note = say(
        paste("Share of a construct's variance explained by its predictors. What counts as high depends on the field.",
              "BIC is only useful for comparing models with the same target."),
        paste("Bagian varians konstruk yang dijelaskan prediktornya. Besar kecilnya bergantung pada bidang ilmu.",
              "BIC hanya berguna untuk membandingkan model dengan tujuan yang sama.")
      ),
      columns = list(construct = construct, r2 = column("R\u00b2"), r2_adjusted = column("Adjusted R\u00b2"), bic = column("BIC"))
    ),
    total = list(
      title = "Total effects",
      note = say("The direct effect plus all indirect effects.", "Direct effect ditambah semua indirect effect."), columns = parameter
    ),
    fit = list(
      title = "Model fit (SRMR)",
      note = say(
        paste("Difference between the observed and model-implied correlations. The saturated model tests only the measurement;",
              "the estimated model also tests the paths. The guideline of below %s comes from CB-SEM and is debated for PLS-SEM."),
        paste("Selisih korelasi data dan korelasi menurut model. Saturated model hanya menguji pengukuran,",
              "estimated model ikut menguji jalur. Pedoman di bawah %s berasal dari CB-SEM dan masih diperdebatkan untuk PLS-SEM."),
        number_text(SRMR_GUIDE, 2)
      ),
      columns = list(measure = column("Model", "text"), value = column("SRMR"))
    )
  )
}

r2_table <- function(fit) {
  table <- data.frame(construct = names(fit$r2), r2 = unname(fit$r2), r2_adjusted = unname(adjusted_r2(fit)))
  if (!is_corrected(fit)) table$bic <- unname(bic_values(fit))
  table
}

structural_data <- function(result) {
  fit <- result$fit
  model <- fit$model
  edges <- model$index$edges
  # SRMR estimated model menguji jalur utama saja; istilah interaksi bukan
  # bagian dari model korelasi antarindikator.
  linear <- structural_model(fit$correlation, model$inner)$paths
  implied <- implied_correlation(fit$correlation, linear, model)
  # Komponen higher-order construct berupa skor; PLSc melemahkannya kembali agar sebanding dengan data.
  loadings <- if (is_corrected(fit)) fit$loadings * sqrt(part_quality(model$item, fit$lower)) else fit$loadings
  list(
    paths = cbind(
      data.frame(from = model$nodes[edges[, 1]], to = model$nodes[edges[, 2]]),
      parameter_table(result, "paths")[-1], f2 = fit$f2[edges], vif = fit$vif[edges]
    ),
    r2 = r2_table(fit),
    total = parameter_table(result, "total"),
    fit = data.frame(measure = c("Saturated model", "Estimated model"), value = c(
      srmr(fit$r, loadings, fit$correlation, model), srmr(fit$r, loadings, implied, model)
    ))
  )
}

structural_module <- function() {
  module(
    "structural", tables = structural_tables, data = structural_data,
    statuses = function(result) list(paths = list(vif = vif_status(result$fit$vif[result$fit$model$index$edges]))),
    findings = function(result) {
      c(judge_inner_vif(result$fit), if (result$sound) judge_paths(result$bootstrap),
        judge_effect_sizes(result$fit), judge_attenuation(result$fit), judge_sample(result$fit, result$level))
    }
  )
}
