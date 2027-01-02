# Modul perbandingan kelompok: menyajikan dan menilai hasil compare_groups().

# Peringatan muncul bila kelompok terkecil hanya mampu mendeteksi jalur di atas
# angka ini (inverse square root method, Kock & Hadaya, 2018) atau bila nisbah
# ukuran kelompok melebihi GROUP_RATIO. Keduanya pilihan praktis aplikasi, dan
# rumusnya untuk satu jalur; selisih dua jalur memerlukan sampel lebih besar.
GROUP_PATH_LIMIT <- 0.25
GROUP_RATIO <- 2

group_modules_tables <- function() {
  text <- function(label) column(label, "text")
  first <- column(say("Group 1", "Kelompok 1"))
  second <- column(say("Group 2", "Kelompok 2"))
  pair <- text(say("Groups compared", "Kelompok yang dibandingkan"))
  difference <- list(
    parameter = text(say("Path", "Jalur")), pair = pair, first = first, second = second, difference = column(say("Difference", "Selisih")),
    lower = column(say("Lower bound (permutation)", "Batas bawah (permutation)")),
    upper = column(say("Upper bound (permutation)", "Batas atas (permutation)")),
    p = column("p value (permutation)", "p"), p_holm = column("p value (permutation, Holm)", "p"),
    p_mga = column("p value (bootstrap MGA)", "p"), comparable = text(say("Comparable?", "Dapat dibandingkan?"))
  )
  note <- say(
    paste("Permutation test: group membership is shuffled many times to see which differences arise by chance.",
          "The difference is significant when its p value (permutation) is at most 1 minus the confidence level (0.05 for 95%). Read it only for",
          "paths with \"yes\" under Comparable.",
          "When three or more groups are compared, decide with the Holm p value instead: it corrects for the number of pairs within each path,",
          "not for the number of paths.",
          "Bootstrap MGA (multigroup analysis) is a second test; if the two disagree, the difference is uncertain. With many paths, some differences",
          "appear by chance."),
    paste("Permutation test: anggota kelompok diacak berulang kali untuk melihat selisih yang muncul karena kebetulan.",
          "Selisihnya signifikan bila p value (permutation) paling besar 1 dikurangi confidence level (0,05 untuk 95%). Baca hanya untuk jalur yang",
          "bertanda \"ya\" di kolom Dapat dibandingkan. Bila tiga kelompok atau lebih dibandingkan, putuskan dengan p value Holm:",
          "nilai itu mengoreksi banyaknya pasangan di setiap jalur, bukan banyaknya jalur.",
          "Bootstrap MGA (multigroup analysis) adalah uji kedua; bila keduanya berbeda, selisihnya belum pasti. Bila",
          "jalurnya banyak, sebagian selisih muncul karena kebetulan.")
  )
  list(
    group_omnibus = list(
      title = say("Test across all groups", "Uji semua kelompok sekaligus"),
      note = say(
        paste("One permutation test per path: is there any difference among the groups? A significant result does not say which groups differ;",
              "the table of pairs does. The p values are not adjusted for the number of paths. The effect of every group is under \"Paths in each group\"."),
        paste("Satu permutation test per jalur: adakah perbedaan di antara semua kelompok? Hasil yang signifikan belum menunjukkan kelompok mana yang",
              "berbeda; itu ada di tabel pasangan. P value-nya tidak disesuaikan dengan banyaknya jalur. Nilai setiap kelompok ada di \"Jalur di setiap kelompok\".")
      ),
      columns = list(parameter = text(say("Path", "Jalur")), comparable = text(say("Comparable?", "Dapat dibandingkan?")),
                     low_group = text(say("Lowest in", "Terendah di")), low = column(say("Lowest value", "Nilai terendah")),
                     high_group = text(say("Highest in", "Tertinggi di")), high = column(say("Highest value", "Nilai tertinggi")),
                     p = column("p value (permutation)", "p"))
    ),
    group_micom = list(
      title = "Measurement invariance (MICOM)",
      note = say(
        paste("MICOM: measurement invariance of composite models. First make sure yourself that all groups received the",
              "same questions and coding (configural invariance).",
              "c is the correlation between scores built with the weights of each group; it should not be clearly below 1.",
              "If compositional invariance holds, paths can be compared. If means, variances, and paths do not differ significantly either, the",
              "groups may be analysed together."),
        paste("MICOM: measurement invariance of composite models. Pastikan dulu sendiri bahwa semua kelompok mendapat",
              "pertanyaan dan pengodean yang sama (configural invariance).",
              "c adalah korelasi skor yang dibentuk dengan weight masing-masing kelompok; nilainya tidak boleh jelas di bawah 1.",
              "Bila compositional invariance terpenuhi, jalur boleh dibandingkan. Bila rata-rata, varians, dan jalurnya juga tidak berbeda",
              "signifikan, kelompoknya boleh digabung.")
      ),
      columns = list(construct = construct_column(), pair = pair, c = column("c"),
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
      note = say("The measurement should be adequate in every group.", "Pengukuran sebaiknya memadai di setiap kelompok."),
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
    base <- if (NROW(row) && !is.na(row$term)) stats::na.omit(c(row$predictor, row$moderator, row$second)) else name
    c(base, unlist(lapply(base, function(item) intersect(model$indicators[[item]], model$measured$parts))))
  }
  edges <- lapply(seq_len(nrow(model$index$edges)), function(k) model$nodes[model$index$edges[k, ]])
  vapply(c(edges, model$routes), function(route) !any(unlist(lapply(route, involved)) %in% weak), NA)
}

groups_data <- function(result) {
  groups <- result$groups
  if (is.null(groups) || !is.null(groups$failed)) return(list())
  compared <- if (is.null(groups$pairs)) pair_data(groups) else many_data(groups)
  c(compared, list(
    group_estimates = per_group(groups, function(k) {
      parameter_table(list(fit = groups$fits[[k]], bootstrap = groups$bootstraps[[k]]), "paths")
    }),
    group_reliability = per_group(groups, function(k) {
      quality <- groups$fits[[k]]$reliability
      data.frame(construct = as.character(rownames(quality)), quality, row.names = NULL)
    })
  ))
}

comparable_text <- function(yes) ifelse(is.na(yes), say("not tested", "belum diuji"), ifelse(yes, say("yes", "ya"), say("no", "tidak")))

pair_data <- function(groups) {
  paths <- cbind(groups$paths["parameter"], comparable = comparable_text(comparable_paths(groups)), groups$paths[-1])
  named <- function(table) structure(table, labels = stats::setNames(groups$labels, c("first", "second")))
  of_kind <- function(kind) named(paths[paths$kind == kind, names(paths) != "kind", drop = FALSE])
  micom <- groups$micom
  micom$result <- invariance_text(micom)
  list(
    group_micom = micom[c("construct", "result", setdiff(names(micom), c("construct", "result", "reversed", "composed", "equal")))],
    group_paths = of_kind("paths"), group_indirect = of_kind("specific")
  )
}

pair_name <- function(pair) paste(pair$labels, collapse = " \u2013 ")

# Tabel setiap pasangan digabung: semua pasangan satu jalur berurutan.
many_data <- function(groups) {
  tables <- lapply(groups$pairs, pair_data)
  together <- function(key) {
    rows <- lapply(seq_along(tables), function(k) {
      table <- tables[[k]][[key]]
      attr(table, "labels") <- NULL
      cbind(table[1], pair = rep(pair_name(groups$pairs[[k]]), nrow(table)), table[-1])
    })
    size <- nrow(rows[[1]])
    do.call(rbind, rows)[order(rep(seq_len(size), length(rows))), ]
  }
  omnibus <- groups$omnibus[groups$omnibus$kind == "paths", names(groups$omnibus) != "kind"]
  yes <- comparable_everywhere(groups)[groups$omnibus$kind == "paths"]
  list(group_omnibus = cbind(omnibus["parameter"], comparable = comparable_text(yes), omnibus[-1]),
       group_micom = together("group_micom"), group_paths = together("group_paths"), group_indirect = together("group_indirect"))
}

# Uji menyeluruh hanya dapat dibaca bila jalurnya dapat dibandingkan di semua pasangan.
comparable_everywhere <- function(groups) {
  each <- vapply(groups$pairs, comparable_paths, logical(nrow(groups$omnibus)))
  apply(matrix(each, ncol = length(groups$pairs)), 1, function(yes) if (any(!yes, na.rm = TRUE)) FALSE else all(yes))
}

# Baris semua kelompok berselang-seling, dengan nama kelompok di kolom kedua.
per_group <- function(groups, table_of) {
  tables <- lapply(seq_along(groups$labels), function(k) {
    table <- table_of(k)
    cbind(table[1], group = rep(groups$labels[k], nrow(table)), table[-1])
  })
  # Kelompok yang bootstrap-nya gagal tetap tampil, intervalnya kosong.
  columns <- names(tables[[which.max(lengths(tables))]])
  tables <- lapply(tables, function(table) {
    table[setdiff(columns, names(table))] <- NA_real_
    table[columns]
  })
  merged <- do.call(rbind, tables)
  size <- nrow(tables[[1]])
  merged[order(rep(seq_len(size), length(tables))), ]
}

invariance_text <- function(micom) {
  text <- ifelse(micom$equal, say("full", "penuh"), say("partial", "parsial"))
  text[micom$composed %in% FALSE] <- say("not established", "tidak terpenuhi")
  text[is.na(micom$composed)] <- say("not tested", "belum diuji")
  text[micom$reversed] <- say("direction unstable", "arah tidak stabil")
  text
}

# Hasil langkah 2 MICOM menurut urutan baris tabelnya.
micom_composed <- function(groups) {
  if (is.null(groups$pairs)) return(groups$micom$composed)
  as.vector(t(matrix(vapply(groups$pairs, function(pair) pair$micom$composed, logical(nrow(groups$pairs[[1]]$micom))), ncol = length(groups$pairs))))
}

groups_statuses <- function(result) {
  groups <- result$groups
  if (is.null(groups) || !is.null(groups$failed)) return(list())
  quality <- groups_data(result)$group_reliability
  list(
    group_micom = list(c = ifelse(micom_composed(groups) %in% FALSE, "warn", "")),
    group_reliability = list(rho_a = rho_status(quality$rho_a, 1), rho_c = rho_status(quality$rho_c, RELIABILITY_REDUNDANT), ave = low_status(quality$ave, AVE_GOOD))
  )
}

judge_group_sizes <- function(groups) {
  smallest <- min(groups$size)
  detectable <- (stats::qnorm(1 - (1 - groups$level) / 2) + stats::qnorm(POWER)) / sqrt(smallest)
  uneven <- max(groups$size) > GROUP_RATIO * smallest
  text <- if (length(groups$size) == 2) {
    say("%s: \"%s\" has %d respondents and \"%s\" has %d.", "%s: \"%s\" berisi %d responden dan \"%s\" berisi %d.",
        groups$name, groups$labels[1], as.integer(groups$size[1]), groups$labels[2], as.integer(groups$size[2]))
  } else {
    say("%s, respondents per group: %s.", "%s, banyaknya responden per kelompok: %s.", groups$name,
        paste(sprintf("%s (%d)", quote_each(groups$labels), as.integer(groups$size)), collapse = ", "))
  }
  if (groups$others) {
    text <- paste(text, say("%d respondents in other groups or without an answer are not part of this comparison.",
                            "%d responden dari kelompok lain atau tanpa jawaban tidak ikut dibandingkan.", as.integer(groups$others)))
  }
  if (detectable > GROUP_PATH_LIMIT) {
    text <- paste(text, say("With 80%% power, %s can only detect paths of about %s or larger, so existing differences are easily missed.",
                            paste("Dengan power 80%%, %s hanya mampu mendeteksi jalur sekitar %s atau lebih,",
                                  "jadi perbedaan yang sebenarnya ada mudah terlewat."),
                            if (length(groups$labels) > 2) say("the smallest group", "kelompok terkecil") else say("the smaller group", "kelompok yang lebih kecil"),
                            number_text(detectable, 2)))
  }
  if (uneven) {
    text <- paste(text, say("The group sizes are very uneven, which makes the tests less reliable.",
                            "Ukuran kelompoknya sangat timpang sehingga hasil uji kurang dapat diandalkan."))
  }
  list(finding(if (detectable > GROUP_PATH_LIMIT || uneven) "warn" else "info", say("Groups compared", "Kelompok yang dibandingkan"), text))
}

judge_reversed <- function(groups) {
  reversed <- groups$micom$construct[groups$micom$reversed]
  if (!length(reversed)) return(list())
  list(finding("warn", say("The direction of some constructs is unstable across groups", "Arah sebagian konstruk tidak stabil antarkelompok"), say(
    paste("The scores of %s run in opposite directions in the two groups or change direction easily.",
          "Paths with these constructs cannot be compared. Check whether their indicators point in the same direction."),
    paste("Skor %s berlawanan arah di kedua kelompok atau mudah berbalik arah.",
          "Jalur dengan konstruk ini tidak dapat dibandingkan. Periksa apakah semua indikatornya searah."), quote_list(reversed)
  ), "group_micom"))
}

judge_dropped <- function(groups) {
  lost <- groups$labels[vapply(groups$bootstraps, is.null, NA)]
  c(
    if (groups$dropped > 0) {
      share <- groups$dropped / groups$samples
      list(finding(if (share > BAD_DRAW_SHARE) "warn" else "info", say("Some permutations were dropped", "Sebagian permutasi dibuang"), say(
        "%d of %d permutations gave no usable solution. The more are dropped, the less you can trust the p values.",
        "%d dari %d permutasi tidak punya solusi yang layak. Makin banyak yang dibuang, makin tidak dapat dipercaya p value-nya.",
        as.integer(groups$dropped), as.integer(groups$samples)
      )))
    },
    if (length(lost)) list(finding("warn", say("Intervals for a group are not available", "Interval untuk satu kelompok tidak tersedia"), say(
      "More than half of the bootstrap samples failed in %s, so its intervals and the bootstrap MGA are left empty.",
      "Lebih dari separuh bootstrap sample gagal di %s, jadi interval kelompok itu dan bootstrap MGA dikosongkan.", quote_list(lost)
    ))),
    judge_group_bootstraps(groups)
  )
}

# p value terkecil setelah koreksi Holm adalah pasangan / (permutasi + 1).
judge_holm_resolution <- function(groups) {
  pairs <- length(groups$pairs)
  # Permutasi yang dibuang tidak ikut menentukan p value terkecil.
  dropped <- max(0, unlist(lapply(groups$pairs, function(pair) pair$dropped)))
  if (!pairs || !groups$tested || pairs / (groups$samples - dropped + 1) <= 1 - groups$level) return(list())
  list(finding("warn", say("Too few permutations for this many groups", "Permutasi terlalu sedikit untuk kelompok sebanyak ini"), say(
    "With %d pairs, %d usable permutations can never give a significant Holm p value. At least %d usable permutations are needed; choose more samples.",
    "Dengan %d pasangan, %d permutasi yang layak tidak mungkin memberi p value Holm yang signifikan. Perlu paling sedikit %d yang layak; tambah sampelnya.",
    as.integer(pairs), as.integer(groups$samples - dropped), as.integer(ceiling(pairs / (1 - groups$level)))
  ), "group_paths"))
}

# Kelompok yang sebagian bootstrap sample-nya gagal atau berbalik arah.
judge_group_bootstraps <- function(groups) {
  notes <- unlist(Map(function(bootstrap, label) {
    if (is.null(bootstrap)) return(NULL)
    share <- (bootstrap$failed + bootstrap$inadmissible) / bootstrap$samples
    flips <- names(bootstrap$flips)[bootstrap$flips > FLIP_SHARE]
    c(
      if (share > BAD_DRAW_SHARE) say("in \"%s\", %s of the samples were dropped", "di \"%s\", %s sampel dibuang", label, percent_text(round(share, 3))),
      if (length(flips)) say("in \"%s\", the scores of %s often change direction", "di \"%s\", skor %s sering berbalik arah", label, quote_list(flips))
    )
  }, groups$bootstraps, groups$labels))
  if (!length(notes)) return(list())
  list(finding("warn", say("Bootstrapping is unstable in a group", "Bootstrapping tidak stabil di satu kelompok atau lebih"), say(
    "Bootstrapping per group: %s. Be careful with the intervals of that group and with the bootstrap MGA.",
    "Bootstrapping per kelompok: %s. Berhati-hatilah dengan interval kelompok itu dan dengan bootstrap MGA.", paste(notes, collapse = "; ")
  ), "group_estimates"))
}

# Batas c yang rendah berarti weight sangat berubah-ubah antarpermutasi, sehingga
# perbedaan komposit yang besar pun lolos uji (OU-2).
judge_weak_test <- function(groups) {
  micom <- groups$micom
  vague <- micom[!micom$reversed & micom$composed %in% TRUE & (micom$c_limit < WEAK_COMPOSITION) %in% TRUE, ]
  if (!nrow(vague)) return(list())
  list(finding("warn", say("The MICOM test has little power for some constructs", "Uji MICOM kurang peka untuk sebagian konstruk"), say(
    "The weights vary so much between permutations that even a very low correlation c would pass: %s. Passing the test says little here.",
    "Weight sangat berubah-ubah antarpermutasi sehingga korelasi c yang sangat rendah pun masih lolos: %s. Lolos uji tidak banyak artinya di sini.",
    paste(quote_each(vague$construct), number_text(vague$c_limit, 2), collapse = "; ")
  ), "group_micom"))
}

judge_invariance <- function(groups) {
  micom <- groups$micom
  weak <- micom$construct[!micom$composed & !micom$reversed]
  if (length(weak)) {
    return(list(finding("warn", say("Some constructs are not formed the same way in both groups", "Sebagian konstruk tidak terbentuk sama di kedua kelompok"), say(
      "Compositional invariance is not established for %s. Do not compare the paths that involve these constructs.",
      "Compositional invariance tidak terpenuhi pada %s. Jangan membandingkan jalur yang melibatkan konstruk itu.", quote_list(weak)
    ), "group_micom")))
  }
  if (any(micom$reversed)) return(list())
  if (all(micom$equal)) {
    return(list(finding("ok", say("Full measurement invariance", "Measurement invariance penuh"), say(
      paste("No difference was detected in how the constructs are formed, or in their means and variances.",
            "Paths can be compared. The groups may be analysed together only if their paths do not differ either."),
      paste("Tidak ditemukan perbedaan pada cara konstruk terbentuk, rata-rata, maupun varians skornya.",
            "Jalur boleh dibandingkan. Kedua kelompok boleh dianalisis bersama hanya bila jalurnya juga tidak berbeda.")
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

judge_held <- function(groups) {
  list(finding("warn", say("The path differences are not interpreted", "Selisih jalur tidak ditafsirkan"), say(
    "The measurement model or the predictors have serious problems in %s, so a path difference can come from the measurement. Check that group on its own first.",
    "Model pengukuran atau prediktornya bermasalah berat di %s, jadi selisih jalur bisa berasal dari pengukurannya. Periksa kelompok itu secara terpisah lebih dahulu.",
    quote_list(groups$labels[!groups$sound])
  ), "group_paths"))
}

judge_differences <- function(groups) {
  table <- groups$paths
  allowed <- comparable_paths(groups)
  if (!any(allowed)) return(list())
  significant <- table$p <= risk(groups$level)
  differs <- table[allowed & significant, ]
  only_mga <- table$parameter[allowed & !significant & (table$p_mga <= risk(groups$level)) %in% TRUE]
  unconfirmed <- if (length(only_mga)) {
    paste0(" ", say("Only bootstrap MGA finds a difference for %s. SimpulSEM follows the permutation test, so treat it as not established.",
                    paste("Hanya bootstrap MGA yang menemukan perbedaan pada %s. SimpulSEM mengikuti",
                          "permutation test, jadi anggap perbedaan itu belum terbukti."),
                    quote_list(only_mga)))
  }
  if (!nrow(differs)) {
    return(list(finding("info", say("No significant path differences", "Tidak ada selisih jalur yang signifikan"), paste0(say(
      "There is not enough evidence that any comparable path differs between the groups. This is not proof that the paths are equal.",
      "Tidak cukup bukti bahwa ada jalur yang berbeda antara kedua kelompok, di antara jalur yang boleh dibandingkan. Ini bukan bukti bahwa jalurnya sama."
    ), unconfirmed), "group_paths")))
  }
  lines <- sprintf("%s (%s %s, %s %s)", quote_each(differs$parameter), groups$labels[1], number_text(differs$first), groups$labels[2], number_text(differs$second))
  disputed <- differs$p_mga > risk(groups$level)
  text <- say("The permutation test finds a difference for: %s.", "Permutation test menemukan perbedaan pada: %s.", paste(lines, collapse = "; "))
  if (any(disputed %in% TRUE)) {
    text <- paste(text, say("Bootstrap MGA does not confirm %s, so be careful with that difference.",
                            "Bootstrap MGA tidak menguatkan %s, jadi berhati-hatilah dengan perbedaan itu.", quote_list(differs$parameter[disputed %in% TRUE])))
  }
  list(finding("info", say("Paths that differ between the groups", "Jalur yang berbeda antarkelompok"), paste0(text, unconfirmed),
               if (any(differs$kind == "paths")) "group_paths" else "group_indirect"))
}

judge_group_quality <- function(groups) {
  poor <- unlist(lapply(seq_along(groups$fits), function(k) {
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

judge_not_tested <- function(groups) {
  text <- if (isTRUE(groups$too_few)) {
    say("There are too few usable samples for this confidence level. At least %d are needed, not counting %d dropped permutations.",
        "Sampel yang dapat dipakai terlalu sedikit untuk confidence level ini. Diperlukan paling sedikit %d, di luar %d permutasi yang dibuang.",
        as.integer(ceiling(2 / risk(groups$level))), as.integer(groups$dropped))
  } else if (groups$samples > 0) {
    say("More than half of the permutations gave no usable solution, so the groups are too small for this model.",
        "Lebih dari separuh permutasi tidak punya solusi yang layak, jadi kelompoknya terlalu kecil untuk model ini.")
  } else {
    say("Run bootstrapping to test measurement invariance and the path differences.",
        "Jalankan bootstrapping untuk menguji measurement invariance dan selisih jalur.")
  }
  list(finding(if (groups$samples > 0) "warn" else "info", say("The differences have not been tested", "Selisihnya belum diuji"), text, "group_paths"))
}

judge_groups <- function(result) {
  groups <- result$groups
  if (is.null(groups)) return(list())
  if (!is.null(groups$failed)) {
    return(list(finding("warn", say("The groups cannot be compared", "Kelompok tidak dapat dibandingkan"), groups$failed[[current_language()]])))
  }
  sizes <- judge_group_sizes(groups)
  if (!is.null(groups$pairs)) return(c(sizes, judge_many(groups)))
  if (!groups$usable) {
    return(c(sizes, list(finding("warn", say("The groups cannot be compared", "Kedua kelompok tidak dapat dibandingkan"), say(
      "The model has no usable solution in at least one of the groups. Simplify the model or collect more data.",
      "Model tidak punya solusi yang layak di salah satu kelompok. Sederhanakan model atau tambah data."
    )))))
  }
  if (!groups$pooled_usable) {
    return(c(sizes, list(finding("warn", say("The groups cannot be tested", "Kedua kelompok tidak dapat diuji"), say(
      paste("Each group has a usable solution, but the two groups together do not, often because their relationships run in opposite",
            "directions. MICOM and the permutation test need the combined data. Read the paths of each group separately."),
      paste("Setiap kelompok punya solusi yang layak, tetapi gabungan keduanya tidak, sering kali karena hubungannya berlawanan",
            "arah. MICOM dan permutation test memerlukan data gabungan. Baca jalur setiap kelompok secara terpisah.")
    ), "group_estimates"))))
  }
  if (!groups$tested) return(c(sizes, judge_not_tested(groups)))
  c(sizes, judge_dropped(groups), judge_group_quality(groups), judge_reversed(groups), judge_invariance(groups), judge_weak_test(groups),
    if (all(groups$sound)) judge_differences(groups) else judge_held(groups))
}

# Tiga kelompok atau lebih: temuan semua pasangan dirangkum, tidak diulang per pasangan.
judge_many <- function(groups) {
  bad <- groups$labels[!vapply(groups$fits, is_usable, NA)]
  if (length(bad)) {
    return(list(finding("warn", say("The groups cannot be compared", "Kelompok tidak dapat dibandingkan"), say(
      "The model has no usable solution in %s. Leave that group out, simplify the model, or collect more data.",
      "Model tidak punya solusi yang layak di %s. Keluarkan kelompok itu, sederhanakan model, atau tambah data.", quote_list(bad)
    ))))
  }
  if (!groups$samples) {
    return(judge_not_tested(groups))
  }
  tested <- vapply(groups$pairs, function(pair) pair$tested, NA)
  c(judge_untested(groups, tested), judge_many_dropped(groups), judge_holm_resolution(groups), judge_group_bootstraps(groups), judge_group_quality(groups),
    if (any(tested)) judge_many_invariance(groups$pairs[tested]),
    if (any(tested)) if (all(groups$sound)) judge_many_differences(groups) else judge_held(groups))
}

judge_untested <- function(groups, tested) {
  parts <- c(if (any(!tested)) vapply(groups$pairs[!tested], pair_name, ""), if (all(is.na(groups$omnibus$p))) say("all groups together", "semua kelompok sekaligus"))
  if (!length(parts)) return(list())
  list(finding("warn", say("Some comparisons could not be tested", "Sebagian perbandingan tidak dapat diuji"), say(
    paste("Not tested: %s. Too few samples gave a usable solution for this confidence level, or the combined data have none.",
          "Use more bootstrap samples, or read the paths of each group separately."),
    paste("Tidak diuji: %s. Sampel yang solusinya layak terlalu sedikit untuk confidence level ini, atau data gabungannya tidak punya solusi yang layak.",
          "Tambah bootstrap sample, atau baca jalur setiap kelompok secara terpisah."), quote_list(parts)
  ), "group_estimates"))
}

judge_many_dropped <- function(groups) {
  dropped <- c(vapply(groups$pairs, function(pair) pair$dropped, 0), groups$dropped)
  if (!any(dropped > 0)) return(list())
  names <- c(vapply(groups$pairs, pair_name, ""), say("all groups", "semua kelompok"))
  share <- max(dropped) / groups$samples
  list(finding(if (share > BAD_DRAW_SHARE) "warn" else "info", say("Some permutations were dropped", "Sebagian permutasi dibuang"), say(
    "Permutations without a usable solution, out of %d: %s. The more are dropped, the less you can trust the p values.",
    "Permutasi tanpa solusi yang layak, dari %d: %s. Makin banyak yang dibuang, makin tidak dapat dipercaya p value-nya.",
    as.integer(groups$samples), paste0(quote_each(names), " ", dropped, collapse = ", ")
  )))
}

# Konstruk yang bermasalah per pasangan, misalnya: "A - B": X, Y; "A - C": X.
per_pair <- function(pairs, constructs_of) {
  found <- lapply(pairs, constructs_of)
  has <- lengths(found) > 0
  paste(mapply(function(pair, names) paste0(quote_each(pair_name(pair)), ": ", paste(names, collapse = ", ")), pairs[has], found[has]), collapse = "; ")
}

judge_many_invariance <- function(pairs) {
  reversed <- per_pair(pairs, function(pair) pair$micom$construct[pair$micom$reversed])
  weak <- per_pair(pairs, function(pair) pair$micom$construct[!pair$micom$composed & !pair$micom$reversed])
  vague <- per_pair(pairs, function(pair) pair$micom$construct[!pair$micom$reversed & pair$micom$composed %in% TRUE & (pair$micom$c_limit < WEAK_COMPOSITION) %in% TRUE])
  unequal <- per_pair(pairs, function(pair) pair$micom$construct[!pair$micom$equal])
  warning <- function(title, text) list(finding("warn", title, text, "group_micom"))
  c(
    if (nzchar(reversed)) warning(say("The direction of some constructs is unstable across groups", "Arah sebagian konstruk tidak stabil antarkelompok"), say(
      "Scores run in opposite directions or change direction easily in %s. Paths with these constructs cannot be compared in those pairs.",
      "Skor berlawanan arah atau mudah berbalik arah pada %s. Jalur dengan konstruk ini tidak dapat dibandingkan di pasangan itu.", reversed
    )),
    if (nzchar(weak)) warning(say("Some constructs are not formed the same way in every group", "Sebagian konstruk tidak terbentuk sama di semua kelompok"), say(
      "Compositional invariance is not established in %s. Do not compare the paths that involve these constructs in those pairs.",
      "Compositional invariance tidak terpenuhi pada %s. Jangan membandingkan jalur yang melibatkan konstruk itu di pasangan tersebut.", weak
    )),
    if (!nzchar(weak) && !nzchar(reversed)) {
      title <- if (nzchar(unequal)) {
        say("Partial measurement invariance", "Measurement invariance parsial")
      } else {
        say("Full measurement invariance", "Measurement invariance penuh")
      }
      formed <- say("No difference was detected in how the constructs are formed in any pair, so paths can be compared.",
                    "Tidak ditemukan perbedaan pada cara konstruk terbentuk di semua pasangan, jadi jalur boleh dibandingkan.")
      levels <- if (nzchar(unequal)) say("Means or variances differ in %s, so analyse the groups separately.",
                                         "Rata-rata atau varians berbeda pada %s, jadi analisis setiap kelompok secara terpisah.", unequal)
      list(finding("ok", title, paste(c(formed, levels), collapse = " "), "group_micom"))
    },
    if (nzchar(vague)) warning(say("The MICOM test has little power for some constructs", "Uji MICOM kurang peka untuk sebagian konstruk"), say(
      "The weights vary so much between permutations that even a very low correlation c would pass: %s. Passing the test says little here.",
      "Weight sangat berubah-ubah antarpermutasi sehingga korelasi c yang sangat rendah pun masih lolos: %s. Lolos uji tidak banyak artinya di sini.", vague
    ))
  )
}

judge_many_differences <- function(groups) {
  alpha <- risk(groups$level)
  overall <- groups$omnibus
  overall$significant <- comparable_everywhere(groups) %in% TRUE & (overall$p <= alpha) %in% TRUE
  differs <- matrix(vapply(groups$pairs, function(pair) comparable_paths(pair) %in% TRUE & (pair$paths$p_holm <= alpha) %in% TRUE,
                           logical(nrow(overall))), ncol = length(groups$pairs))
  names <- vapply(groups$pairs, pair_name, "")
  pairs_of <- function(k) paste(quote_each(names[differs[k, ]]), collapse = ", ")
  both <- which(overall$significant & rowSums(differs) > 0)
  vague <- which(overall$significant & rowSums(differs) == 0)
  only_pair <- which(!overall$significant & rowSums(differs) > 0)
  named <- function(rows) paste(sprintf("%s (%s)", quote_each(overall$parameter[rows]), vapply(rows, pairs_of, "")), collapse = "; ")
  sentences <- c(
    if (length(both)) say("These paths differ among the groups, with the pairs that differ after the Holm correction: %s.",
                          "Jalur berikut berbeda antarkelompok, beserta pasangan yang berbeda setelah koreksi Holm: %s.", named(both)),
    if (length(vague)) say("For %s the groups differ somewhere, but no single pair is significant after the correction.",
                           "Pada %s ada perbedaan di antara kelompok, tetapi tidak ada satu pasangan pun yang signifikan setelah koreksi.",
                           quote_list(overall$parameter[vague])),
    if (length(only_pair)) say("A pair differs although the test across all groups is not significant or cannot be read: %s. Be careful with this result.",
                               "Ada pasangan yang berbeda walaupun uji semua kelompok tidak signifikan atau tidak dapat dibaca: %s. Berhati-hatilah dengan hasil ini.",
                               named(only_pair))
  )
  if (!length(sentences)) {
    readable <- any(vapply(groups$pairs, function(pair) any(comparable_paths(pair) %in% TRUE), NA))
    if (!readable) return(list())
    return(list(finding("info", say("No significant path differences", "Tidak ada selisih jalur yang signifikan"), say(
      "There is not enough evidence that any comparable path differs among the groups. This is not proof that the paths are equal.",
      "Tidak cukup bukti bahwa ada jalur yang berbeda antarkelompok, di antara jalur yang boleh dibandingkan. Ini bukan bukti bahwa jalurnya sama."
    ), "group_omnibus")))
  }
  list(finding("info", say("Paths that differ between the groups", "Jalur yang berbeda antarkelompok"), paste(sentences, collapse = " "),
               if (any(overall$kind[c(both, vague, only_pair)] == "paths")) "group_paths" else "group_indirect"))
}

groups_module <- function() {
  module("groups", tables = group_modules_tables, data = groups_data, statuses = groups_statuses, findings = judge_groups, needs = c("weights", "scores", "refit"))
}
