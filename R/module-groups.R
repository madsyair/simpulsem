# Modul perbandingan kelompok: menyajikan dan menilai hasil compare_groups().

# Kelompok kecil di bawah ini hanya mampu mendeteksi jalur yang lebih besar
# dari angka ini (inverse square root method, Kock & Hadaya, 2018).
GROUP_PATH_LIMIT <- 0.25
GROUP_RATIO <- 2

group_modules_tables <- function() {
  text <- function(label) column(label, "text")
  first <- column(say("Group 1", "Kelompok 1"))
  second <- column(say("Group 2", "Kelompok 2"))
  difference <- list(
    parameter = text(say("Path", "Jalur")), first = first, second = second, difference = column(say("Difference", "Selisih")),
    lower = column(say("Lower bound (permutation)", "Batas bawah (permutation)")),
    upper = column(say("Upper bound (permutation)", "Batas atas (permutation)")),
    p = column("p value (permutation)", "p"), p_mga = column("p value (bootstrap MGA)", "p"), comparable = text(say("Comparable?", "Dapat dibandingkan?"))
  )
  note <- say(
    paste("Permutation test: group membership is shuffled many times to see which differences arise by chance.",
          "The difference is significant when it lies outside the two bounds. Read it only for paths with \"yes\" under Comparable.",
          "Bootstrap MGA (multigroup analysis) is a second test; if the two disagree, the difference is uncertain. With many paths, some differences appear by chance."),
    paste("Permutation test: anggota kelompok diacak berulang kali untuk melihat selisih yang muncul karena kebetulan.",
          "Selisihnya signifikan bila berada di luar kedua batas. Baca hanya untuk jalur yang bertanda \"ya\" di kolom Dapat dibandingkan.",
          "Bootstrap MGA (multigroup analysis) adalah uji kedua; bila keduanya berbeda, selisihnya belum pasti. Bila",
          "jalurnya banyak, sebagian selisih muncul karena kebetulan.")
  )
  list(
    group_micom = list(
      title = "Measurement invariance (MICOM)",
      note = say(
        paste("MICOM: measurement invariance of composite models. First make sure yourself that both groups received the",
              "same questions and coding (configural invariance).",
              "c is the correlation between scores built with the weights of each group; it should not be clearly below 1.",
              "If compositional invariance holds, paths can be compared. If means and variances do not differ significantly",
              "either, the groups may be analysed together."),
        paste("MICOM: measurement invariance of composite models. Pastikan dulu sendiri bahwa kedua kelompok mendapat",
              "pertanyaan dan pengodean yang sama (configural invariance).",
              "c adalah korelasi skor yang dibentuk dengan weight masing-masing kelompok; nilainya tidak boleh jelas di bawah 1.",
              "Bila compositional invariance terpenuhi, jalur boleh dibandingkan. Bila rata-rata dan varians juga tidak",
              "berbeda signifikan, kedua kelompok boleh digabung.")
      ),
      columns = list(construct = construct_column(), c = column("c"),
                     c_limit = column(say("Lower bound (permutation)", "Batas bawah (permutation)")), c_p = column(say("p value (c)", "p value (c)"), "p"),
                     mean = column(say("Mean difference", "Selisih rata-rata")), mean_p = column(say("p value (mean)", "p value (rata-rata)"), "p"),
                     variance = column(say("Log variance ratio", "Log rasio varians")), variance_p = column(say("p value (variance)", "p value (varians)"), "p"),
                     result = text(say("Invariance", "Invariance")))
    ),
    group_paths = list(title = say("Path differences between groups", "Selisih jalur antarkelompok"), note = note, columns = difference),
    group_indirect = list(title = say("Indirect effect differences between groups", "Selisih indirect effect antarkelompok"), note = note, columns = difference),
    group_estimates = list(
      title = say("Paths in each group", "Jalur di setiap kelompok"),
      note = say("Do not compare the groups by looking at which paths are significant. Use the test of the difference.",
                 "Jangan membandingkan kelompok hanya dari jalur mana yang signifikan. Pakai uji selisihnya."),
      columns = append(parameter_columns(), list(group = text(say("Group", "Kelompok"))), 1)
    ),
    group_reliability = list(
      title = say("Reliability in each group", "Reliabilitas di setiap kelompok"),
      note = say("The measurement should be adequate in both groups.", "Pengukuran sebaiknya memadai di kedua kelompok."),
      columns = list(construct = construct_column(), group = text(say("Group", "Kelompok")), alpha = column("Cronbach's alpha"),
                     rho_a = column("rho_A"), rho_c = column("rho_C (CR)"), ave = column("AVE"))
    )
  )
}

# Jalur boleh dibandingkan bila komposit yang dilaluinya terbentuk dengan cara
# yang sama di kedua kelompok.
comparable_paths <- function(groups) {
  if (!groups$tested) return(rep(NA, nrow(groups$paths)))
  weak <- groups$micom$construct[!groups$micom$composed]
  model <- groups$fits[[1]]$model
  # Higher-order construct juga bergantung pada komponennya.
  involved <- function(name) {
    row <- model$interactions[model$interactions$term == name, ][1, ]
    base <- if (NROW(row) && !is.na(row$term)) c(row$predictor, row$moderator) else name
    c(base, unlist(lapply(base, function(item) intersect(model$indicators[[item]], model$measured$parts))))
  }
  edges <- lapply(seq_len(nrow(model$index$edges)), function(k) model$nodes[model$index$edges[k, ]])
  vapply(c(edges, model$routes), function(route) !any(unlist(lapply(route, involved)) %in% weak), NA)
}

groups_data <- function(result) {
  groups <- result$groups
  if (is.null(groups) || !is.null(groups$failed)) return(list())
  yes <- comparable_paths(groups)
  verdict <- ifelse(is.na(yes), say("not tested", "belum diuji"), ifelse(yes, say("yes", "ya"), say("no", "tidak")))
  paths <- cbind(groups$paths["parameter"], comparable = verdict, groups$paths[-1])
  named <- function(table) structure(table, labels = stats::setNames(groups$labels, c("first", "second")))
  of_kind <- function(kind) named(paths[paths$kind == kind, names(paths) != "kind", drop = FALSE])
  micom <- groups$micom
  micom$result <- invariance_text(micom)
  list(
    group_micom = micom[c("construct", "result", setdiff(names(micom), c("construct", "result", "composed", "equal")))],
    group_paths = of_kind("paths"), group_indirect = of_kind("specific"),
    group_estimates = per_group(groups, function(k) {
      parameter_table(list(fit = groups$fits[[k]], bootstrap = groups$bootstraps[[k]]), "paths")
    }),
    group_reliability = per_group(groups, function(k) {
      quality <- groups$fits[[k]]$reliability
      data.frame(construct = as.character(rownames(quality)), quality, row.names = NULL)
    })
  )
}

# Baris kedua kelompok berselang-seling, dengan nama kelompok di kolom kedua.
per_group <- function(groups, table_of) {
  tables <- lapply(1:2, function(k) {
    table <- table_of(k)
    cbind(table[1], group = rep(groups$labels[k], nrow(table)), table[-1])
  })
  tables <- lapply(tables, function(table) table[Reduce(intersect, lapply(tables, names))])
  merged <- do.call(rbind, tables)
  size <- nrow(tables[[1]])
  merged[order(rep(seq_len(size), 2)), ]
}

invariance_text <- function(micom) {
  ifelse(is.na(micom$composed), say("not tested", "belum diuji"),
         ifelse(!micom$composed, say("not established", "tidak terpenuhi"), ifelse(micom$equal, say("full", "penuh"), say("partial", "parsial"))))
}

groups_statuses <- function(result) {
  groups <- result$groups
  if (is.null(groups) || !is.null(groups$failed)) return(list())
  quality <- groups_data(result)$group_reliability
  list(
    group_micom = list(c = ifelse(groups$micom$composed %in% FALSE, "warn", "")),
    group_reliability = list(rho_a = rho_status(quality$rho_a, 1), rho_c = rho_status(quality$rho_c, RELIABILITY_REDUNDANT), ave = low_status(quality$ave, AVE_GOOD))
  )
}

judge_group_sizes <- function(groups) {
  smallest <- min(groups$size)
  detectable <- (stats::qnorm(1 - (1 - groups$level) / 2) + stats::qnorm(POWER)) / sqrt(smallest)
  uneven <- max(groups$size) > GROUP_RATIO * smallest
  text <- say("%s: \"%s\" has %d respondents and \"%s\" has %d.", "%s: \"%s\" berisi %d responden dan \"%s\" berisi %d.",
              groups$name, groups$labels[1], as.integer(groups$size[1]), groups$labels[2], as.integer(groups$size[2]))
  if (groups$others) {
    text <- paste(text, say("%d respondents in other groups or without an answer are not part of this comparison.",
                            "%d responden dari kelompok lain atau tanpa jawaban tidak ikut dibandingkan.", as.integer(groups$others)))
  }
  if (detectable > GROUP_PATH_LIMIT) {
    text <- paste(text, say("With 80%% power, the smaller group can only detect paths of about %s or larger, so existing differences are easily missed.",
                            "Dengan power 80%%, kelompok yang lebih kecil hanya mampu mendeteksi jalur sekitar %s atau lebih, jadi",
                            "perbedaan yang sebenarnya ada mudah terlewat.",
                            number_text(detectable, 2)))
  }
  if (uneven) {
    text <- paste(text, say("The group sizes are very uneven, which makes the tests less reliable.",
                            "Ukuran kelompoknya sangat timpang sehingga hasil uji kurang dapat diandalkan."))
  }
  list(finding(if (detectable > GROUP_PATH_LIMIT || uneven) "warn" else "info", say("Groups compared", "Kelompok yang dibandingkan"), text))
}

judge_invariance <- function(groups) {
  micom <- groups$micom
  weak <- micom$construct[!micom$composed]
  if (length(weak)) {
    return(list(finding("warn", say("Some constructs are not formed the same way in both groups", "Sebagian konstruk tidak terbentuk sama di kedua kelompok"), say(
      "Compositional invariance is not established for %s. Do not compare the paths that involve these constructs.",
      "Compositional invariance tidak terpenuhi pada %s. Jangan membandingkan jalur yang melibatkan konstruk itu.", quote_list(weak)
    ), "group_micom")))
  }
  if (all(micom$equal)) {
    return(list(finding("ok", say("Full measurement invariance", "Measurement invariance penuh"), say(
      paste("No difference was detected in how the constructs are formed, or in their means and variances.",
            "Paths can be compared, and the groups may be analysed together."),
      paste("Tidak ditemukan perbedaan pada cara konstruk terbentuk, rata-rata, maupun varians skornya.",
            "Jalur boleh dibandingkan, dan kedua kelompok boleh dianalisis bersama.")
    ), "group_micom")))
  }
  list(finding("ok", say("Partial measurement invariance", "Measurement invariance parsial"), say(
    paste("No difference was detected in how the constructs are formed, so paths can be compared.",
          "Means or variances differ for %s, so analyse the groups separately."),
    paste("Tidak ditemukan perbedaan pada cara konstruk terbentuk, jadi jalur boleh dibandingkan.",
          "Rata-rata atau varians berbeda pada %s, jadi analisis kedua kelompok secara terpisah."),
    quote_list(micom$construct[!micom$equal])
  ), "group_micom"))
}

judge_differences <- function(groups) {
  table <- groups$paths
  allowed <- comparable_paths(groups)
  if (!any(allowed)) return(list())
  significant <- table$p <= 1 - groups$level
  differs <- table[allowed & significant, ]
  if (!nrow(differs)) {
    return(list(finding("info", say("No significant path differences", "Tidak ada selisih jalur yang signifikan"), say(
      "There is not enough evidence that any comparable path differs between the groups. This is not proof that the paths are equal.",
      "Tidak cukup bukti bahwa ada jalur yang berbeda antara kedua kelompok, di antara jalur yang boleh dibandingkan. Ini bukan bukti bahwa jalurnya sama."
    ), "group_paths")))
  }
  lines <- sprintf("%s (%s %s, %s %s)", quote_each(differs$parameter), groups$labels[1], number_text(differs$first), groups$labels[2], number_text(differs$second))
  disputed <- differs$p_mga > 1 - groups$level
  text <- say("The permutation test finds a difference for: %s.", "Permutation test menemukan perbedaan pada: %s.", paste(lines, collapse = "; "))
  if (any(disputed %in% TRUE)) {
    text <- paste(text, say("Bootstrap MGA does not confirm %s, so be careful with that difference.",
                            "Bootstrap MGA tidak menguatkan %s, jadi berhati-hatilah dengan perbedaan itu.", quote_list(differs$parameter[disputed %in% TRUE])))
  }
  list(finding("info", say("Paths that differ between the groups", "Jalur yang berbeda antarkelompok"), text,
               if (any(differs$kind == "paths")) "group_paths" else "group_indirect"))
}

quote_each <- function(x) paste0("\"", x, "\"")

judge_group_quality <- function(groups) {
  poor <- unlist(lapply(1:2, function(k) {
    quality <- groups$fits[[k]]$reliability
    if (!length(quality)) return(NULL)
    low <- rho_status(quality[, "rho_c"], Inf) != "" | low_status(quality[, "ave"], AVE_GOOD) != ""
    if (any(low)) sprintf("%s (%s)", quote_each(rownames(quality)[low]), groups$labels[k])
  }))
  if (!length(poor)) return(list())
  list(finding("warn", say("Weak measurement in one of the groups", "Pengukuran lemah di salah satu kelompok"), say(
    "Reliability or AVE is low for %s. A difference between groups can then come from the measurement.",
    "Reliabilitas atau AVE rendah pada %s. Perbedaan antarkelompok bisa berasal dari pengukurannya.", paste(poor, collapse = ", ")
  ), "group_reliability"))
}

judge_groups <- function(result) {
  groups <- result$groups
  if (is.null(groups)) return(list())
  if (!is.null(groups$failed)) return(list(finding("warn", say("The groups cannot be compared", "Kedua kelompok tidak dapat dibandingkan"), groups$failed)))
  sizes <- judge_group_sizes(groups)
  if (!groups$usable) {
    return(c(sizes, list(finding("warn", say("The groups cannot be compared", "Kedua kelompok tidak dapat dibandingkan"), say(
      "The model has no usable solution in at least one of the groups. Simplify the model or collect more data.",
      "Model tidak punya solusi yang layak di salah satu kelompok. Sederhanakan model atau tambah data."
    )))))
  }
  if (!groups$tested) {
    text <- if (groups$samples > 0) {
      say("More than half of the permutations gave no usable solution, so the groups are too small for this model.",
          "Lebih dari separuh permutasi tidak punya solusi yang layak, jadi kelompoknya terlalu kecil untuk model ini.")
    } else {
      say("Run bootstrapping to test measurement invariance and the path differences.",
          "Jalankan bootstrapping untuk menguji measurement invariance dan selisih jalur.")
    }
    return(c(sizes, list(finding(if (groups$samples > 0) "warn" else "info", say("The differences have not been tested",
                                                                                 "Selisihnya belum diuji"), text, "group_paths"))))
  }
  c(sizes, judge_group_quality(groups), judge_invariance(groups), if (result$sound) judge_differences(groups))
}

groups_module <- function() {
  module("groups", tables = group_modules_tables, data = groups_data, statuses = groups_statuses, findings = judge_groups)
}
