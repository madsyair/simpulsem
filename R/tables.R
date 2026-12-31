# Definisi tabel hasil. Layar, laporan, dan CSV memakai daftar ini, jadi
# tabel baru cukup ditambahkan di sini dan di result_tables().
# Jenis kolom: "text", "number", atau "p".
column <- function(label, type = "number") list(label = label, type = type)

interval_columns <- function() {
  list(
    se = column("Standard error (STDEV)"), t = column("t value"), p = column(say("p value", "p value"), "p"),
    lower = column(say("Lower bound", "Batas bawah")), upper = column(say("Upper bound", "Batas atas"))
  )
}

table_definitions <- function() {
  construct <- column(say("Construct", "Konstruk"), "text")
  indicator <- column(say("Indicator", "Indikator"), "text")
  estimate <- column(say("Coefficient", "Koefisien"))
  lower <- column(say("Lower bound", "Batas bawah"))
  upper <- column(say("Upper bound", "Batas atas"))
  parameter <- c(list(parameter = column(say("Path", "Jalur"), "text"), estimate = estimate), interval_columns())
  c(measurement_tables(construct, indicator, lower, upper), structural_tables(construct, indicator, parameter))
}

measurement_tables <- function(construct, indicator, lower, upper) {
  list(
    indicators = list(
      title = "Outer loadings and weights", stage = "measurement",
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
      title = "Construct reliability and validity", stage = "measurement",
      note = say("How consistently the indicators measure their construct. Reflective constructs with two or more indicators only.",
                 "Seberapa konsisten indikator mengukur konstruknya. Hanya untuk konstruk reflektif dengan dua indikator atau lebih."),
      columns = list(
        construct = construct, alpha = column("Cronbach's alpha"),
        rho_a = column("rho_A"), rho_c = column("rho_C (CR)"),
        ave = column("AVE")
      )
    ),
    htmt = list(
      title = "Heterotrait-monotrait ratio (HTMT)", stage = "measurement",
      note = say("Whether two constructs are really different. The closer to 1, the harder to tell apart.",
                 "Apakah dua konstruk benar-benar berbeda. Makin mendekati 1, makin sulit dibedakan."),
      columns = list(parameter = column(say("Construct pair", "Pasangan konstruk"), "text"),
                     estimate = column("HTMT"), lower = lower, upper = upper)
    ),
    fornell_larcker = list(
      title = "Fornell-Larcker criterion", stage = "measurement",
      note = say("Square root of AVE on the diagonal, construct correlations below. HTMT is more sensitive and should come first.",
                 "Akar AVE di diagonal, korelasi antarkonstruk di bawahnya. HTMT lebih peka dan sebaiknya diutamakan.")
    ),
    cross_loadings = list(
      title = "Cross loadings", stage = "measurement",
      note = say("Correlation of each indicator with every construct. An indicator should be highest on its own construct.",
                 "Korelasi setiap indikator dengan semua konstruk. Indikator seharusnya paling tinggi pada konstruknya sendiri.")
    )
  )
}

structural_tables <- function(construct, indicator, parameter) {
  list(
    paths = list(
      title = "Path coefficients", stage = "structural",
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
      title = "R-square", stage = "structural",
      note = say("Share of a construct's variance explained by its predictors. What counts as high depends on the field.",
                 "Bagian varians konstruk yang dijelaskan prediktornya. Besar kecilnya bergantung pada bidang ilmu."),
      columns = list(construct = construct, r2 = column("R\u00b2"), r2_adjusted = column("Adjusted R\u00b2"))
    ),
    indirect = list(
      title = "Specific indirect effects", stage = "structural",
      note = say(
        paste("Indirect effects that run through a mediator. Complementary: the direct and indirect effects have the same sign.",
              "Competitive: they have opposite signs. Indirect-only: the direct path is not significant (often called full mediation)."),
        paste("Indirect effect yang melewati mediator. Complementary: direct dan indirect effect bertanda sama.",
              "Competitive: tandanya berlawanan. Indirect-only: jalur langsungnya tidak signifikan (sering disebut full mediation).")
      ),
      columns = c(parameter, list(type = column(say("Type of mediation", "Jenis mediasi"), "text")))
    ),
    total = list(
      title = "Total effects", stage = "structural",
      note = say("The direct effect plus all indirect effects.", "Direct effect ditambah semua indirect effect."), columns = parameter
    ),
    prediction = list(
      title = "PLSpredict", stage = "structural",
      note = say("Error when predicting respondents who were not used to build the model. LM is the linear regression benchmark.",
                 "Error saat memprediksi responden yang tidak dipakai membangun model. LM adalah regresi linear sebagai pembanding (benchmark)."),
      columns = list(
        indicator = indicator, construct = construct, q2_predict = column("Q\u00b2predict"), rmse_pls = column("RMSE PLS"),
        rmse_lm = column("RMSE LM"), mae_pls = column("MAE PLS"), mae_lm = column("MAE LM")
      )
    ),
    fit = list(
      title = "Model fit (SRMR)", stage = "structural",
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

# Semua hasil sebagai data.frame dengan nama kolom tetap.
result_tables <- function(fit, bootstrap = NULL, prediction = NULL) {
  model <- fit$model
  groups <- parameter_groups(fit)
  edges <- model$index$edges
  parameter_table <- function(group) {
    if (!is.null(bootstrap)) return(bootstrap$tables[[group]])
    data.frame(parameter = as.character(names(groups[[group]])), estimate = unname(groups[[group]]))
  }
  interval <- function(group, prefix) {
    if (is.null(bootstrap)) return(data.frame(row.names = seq_along(model$item)))
    stats::setNames(bootstrap$tables[[group]][c("lower", "upper")], paste0(prefix, c("_lower", "_upper")))
  }
  indirect <- parameter_table("specific")
  if (!is.null(bootstrap)) indirect$type <- mediation_text(mediation_types(fit, bootstrap))
  implied <- implied_correlation(fit$correlation, fit$paths, model)
  list(
    indicators = cbind(
      data.frame(indicator = model$item, construct = rep(model$constructs, lengths(model$block)),
                 loading = unname(groups$loadings)),
      interval("loadings", "loading"), weight = unname(groups$weights),
      interval("weights", "weight"), vif = unname(outer_vif(fit$r, model))
    ),
    reliability = data.frame(construct = as.character(rownames(fit$reliability)), fit$reliability, row.names = NULL),
    htmt = parameter_table("htmt")[c("parameter", "estimate", if (!is.null(bootstrap)) c("lower", "upper"))],
    fornell_larcker = fornell_larcker(fit),
    cross_loadings = data.frame(indicator = model$item, fit$cross_loadings, row.names = NULL, check.names = FALSE),
    paths = cbind(
      data.frame(from = model$constructs[edges[, 1]], to = model$constructs[edges[, 2]]),
      parameter_table("paths")[-1], f2 = fit$f2[edges], vif = fit$vif[edges]
    ),
    r2 = data.frame(construct = names(fit$r2), r2 = unname(fit$r2), r2_adjusted = unname(adjusted_r2(fit))),
    indirect = indirect, total = parameter_table("total"), prediction = prediction,
    fit = data.frame(measure = c("Saturated model", "Estimated model"), value = c(
      srmr(fit$r, fit$loadings, fit$correlation, model), srmr(fit$r, fit$loadings, implied, model)
    ))
  )
}

# Akar AVE di diagonal, korelasi konstruk di bawahnya.
fornell_larcker <- function(fit) {
  table <- fit$correlation
  table[upper.tri(table)] <- NA
  ave <- stats::setNames(fit$reliability[, "ave"], rownames(fit$reliability))
  diag(table) <- sqrt(ave[rownames(table)])
  data.frame(construct = rownames(table), table, row.names = NULL, check.names = FALSE)
}

# Bentuk siap tampil: setiap kolom membawa judul dan jenisnya sendiri, sehingga
# nama konstruk tidak pernah tertukar dengan nama kolom.
display_tables <- function(tables, statuses = list()) {
  definitions <- table_definitions()
  shown <- lapply(names(definitions), function(key) {
    data <- tables[[key]]
    if (!NROW(data)) return(NULL)
    definition <- definitions[[key]]
    columns <- definition$columns[names(data)]
    if (is.null(definition$columns)) {
      first <- if (key == "cross_loadings") say("Indicator", "Indikator") else say("Construct", "Konstruk")
      columns <- c(list(column(first, "text")), lapply(names(data)[-1], column))
    }
    flags <- lapply(names(data), function(name) unname(statuses[[key]][[name]]) %||% rep("", NROW(data)))
    list(
      key = key, title = definition$title, stage = definition$stage,
      note = definition$note, keys = names(data), labels = vapply(columns, function(col) col$label, "", USE.NAMES = FALSE),
      types = vapply(columns, function(col) col$type, "", USE.NAMES = FALSE),
      values = unname(as.list(data)), flags = flags
    )
  })
  Filter(Negate(is.null), shown)
}
