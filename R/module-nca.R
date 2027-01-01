# Modul NCA (F-21): syarat yang harus ada, tingkat yang diperlukan, dan gabungannya
# dengan IPMA (cIPMA).

nca_tables <- function() {
  pair <- list(target = column(say("Target construct", "Konstruk tujuan"), "text"), construct = column(say("Condition", "Syarat"), "text"))
  levels <- stats::setNames(lapply(NCA_LEVELS, function(level) column(paste0(level, "%"), "percent")), paste0("l", NCA_LEVELS))
  list(
    nca = list(
      title = "Necessary condition analysis (NCA)",
      note = say(
        paste(
          "Effect size d: the share of the plot that stays empty because a high target never occurs with a low condition. A condition counts as",
          "necessary when d is at least 0.1 and p is below 0.05. Ceiling accuracy: the percentage of respondents on or below the ceiling line."
        ),
        paste(
          "Effect size d: bagian grafik yang kosong karena tujuan yang tinggi tidak pernah muncul bersama syarat yang rendah. Syarat dianggap harus ada",
          "bila d paling sedikit 0,1 dan p di bawah 0,05. Ceiling accuracy: persentase responden yang berada di garis batas atau di bawahnya."
        )
      ),
      columns = c(pair, list(effect = column("Effect size d"), p = column("p value", "p"), accuracy = column("Ceiling accuracy (%)", "percent")))
    ),
    nca_levels = list(
      title = say("Bottleneck table: level needed", "Bottleneck table: tingkat yang diperlukan"),
      note = say(
        paste(
          "Read a column as: to reach this level of the target, the condition must be at least this high. Both are percentages of the range observed in",
          "your data. A dash means no minimum is needed."
        ),
        paste(
          "Cara membaca satu kolom: untuk mencapai tingkat tujuan ini, syaratnya paling sedikit setinggi ini. Keduanya dalam persen dari rentang di data",
          "Anda. Tanda strip berarti tidak ada batas minimum."
        )
      ),
      columns = c(pair, levels)
    ),
    nca_below = list(
      title = say("Bottleneck table: respondents below the needed level (%)", "Bottleneck table: responden di bawah tingkat yang diperlukan (%)"),
      note = say("The percentage of respondents who do not yet have the level of the condition needed for each level of the target.",
                 "Persentase responden yang belum mencapai tingkat syarat yang diperlukan untuk setiap tingkat tujuan."),
      columns = c(pair, levels)
    ),
    cipma = list(
      title = "Combined importance-performance map (cIPMA)",
      note = say(
        paste(
          "IPMA and NCA together. Needed level: the lowest score of a necessary condition, on the 0 to 100 scale, with which the target can reach the level",
          "you chose. A dash means the condition is not necessary, no minimum is needed, no respondent reached that target level, or the measurement model",
          "must be fixed first."
        ),
        paste(
          "IPMA dan NCA digabung. Tingkat yang diperlukan: skor terendah suatu syarat, pada skala 0 sampai 100, yang masih memungkinkan tujuan mencapai",
          "sasaran yang Anda pilih. Tanda strip berarti konstruk itu tidak harus ada, tidak ada batas minimum, tidak ada responden yang mencapai sasaran itu,",
          "atau model pengukurannya harus diperbaiki dahulu."
        )
      ),
      columns = c(pair, list(
        importance = column("Importance"), performance = column("Performance"),
        necessary = column(say("Necessary", "Harus ada"), "text"), needed = column(say("Needed level", "Tingkat yang diperlukan"), "percent"),
        below = column(say("Respondents below it (%)", "Responden di bawahnya (%)"), "percent")
      ))
    )
  )
}

nca_data <- function(result) {
  nca <- result$nca
  if (is.null(nca$table)) return(list())
  map <- nca$map
  if (!is.null(map)) {
    # Tingkat yang diperlukan hanya bermakna untuk syarat yang harus ada.
    map$needed[!map$necessary] <- map$below[!map$necessary] <- NA
    map$necessary <- ifelse(map$necessary, say("Yes", "Ya"), say("No", "Tidak"))
    # Model pengukuran yang bermasalah belum boleh ditafsirkan.
    if (!result$sound) map[c("necessary", "needed", "below")] <- list(NA_character_, NA_real_, NA_real_)
  }
  # Di kolom tingkat, NA berarti tanpa batas minimum.
  list(nca = nca$table, nca_levels = nca$levels, nca_below = nca$below, cipma = map)
}

judge_nca <- function(result) {
  nca <- result$nca
  title <- say("Necessary conditions (NCA)", "Syarat yang harus ada (NCA)")
  if (is.null(nca)) return(list())
  if (isTRUE(nca$reason)) return(list(finding("info", say("NCA is not available", "NCA tidak tersedia"), nca_reason(result$fit))))
  skipped <- if (length(nca$negative)) {
    say("Not included because an indicator weight is negative: %s. A high score would then not mean high answers.",
        "Tidak disertakan karena ada weight indikator yang negatif: %s. Skor yang tinggi jadi tidak berarti jawaban yang tinggi.", quote_list(nca$negative))
  }
  if (is.null(nca$table)) return(list(finding("warn", title, skipped)))
  if (!result$sound) {
    wait <- say("Not interpreted yet: first fix the measurement model. Until then, the scores may not stand for the constructs.",
                "Belum ditafsirkan: perbaiki dahulu model pengukurannya. Sebelum itu, skornya belum tentu mewakili konstruknya.")
    return(list(finding("warn", title, paste(c(wait, skipped), collapse = " "), "nca")))
  }
  necessary <- nca$table[nca_necessary(nca$table), ]
  text <- if (nrow(necessary)) {
    pairs <- split(necessary, factor(necessary$target, unique(necessary$target)))
    say("%s Without enough of these, a high target does not occur in your data, whatever the other constructs are. Having them is no guarantee.",
        "%s Tanpa tingkat yang cukup pada konstruk itu, tujuan yang tinggi tidak muncul di data Anda, apa pun nilai konstruk lainnya. Memilikinya bukan jaminan.",
        paste(vapply(pairs, function(rows) {
          say("Needed for \"%s\": %s.", "Harus ada untuk \"%s\": %s.", rows$target[1],
              paste0("\"", rows$construct, "\" (d = ", number_text(rows$effect), ", ", p_equation(rows$p), ")", collapse = ", "))
        }, ""), collapse = " "))
  } else {
    say("No construct meets both criteria (d at least 0.1 and p below 0.05), so your data show no necessary condition.",
        "Tidak ada konstruk yang memenuhi kedua kriteria (d paling sedikit 0,1 dan p di bawah 0,05), jadi data Anda tidak menunjukkan syarat yang harus ada.")
  }
  c(list(finding("info", title, paste(c(text, skipped), collapse = " "), "nca")), judge_cipma(result))
}

judge_cipma <- function(result) {
  map <- result$nca$map
  if (is.null(map)) return(list())
  urgent <- map[map$necessary & !is.na(map$needed) & map$below > 0, ]
  goal <- number_text(result$nca_target, 0)
  reached <- map$target[is.na(map$below)]
  text <- c(
    if (nrow(urgent)) {
      c(say("Target level: %s out of 100.", "Sasaran: %s dari 100.", goal),
        sprintf(say("For \"%s\", \"%s\" must be at least %s; %s%% of respondents are below that.",
                    "Untuk \"%s\", \"%s\" harus paling sedikit %s; %s%% responden masih di bawah itu."),
                urgent$target, urgent$construct, number_text(urgent$needed, 0), number_text(urgent$below, 0)))
    },
    if (length(reached)) {
      say("No respondent reaches the level %s for %s, so choose a lower target level.",
          "Tidak ada responden yang mencapai tingkat %s pada %s, jadi pilih sasaran yang lebih rendah.", goal, quote_list(unique(reached)))
    }
  )
  if (!length(text)) return(list())
  list(finding("info", "Combined importance-performance map (cIPMA)", paste(text, collapse = " "), "cipma"))
}

nca_module <- function() module("nca", "structural", tables = nca_tables, data = nca_data, findings = judge_nca, needs = c("weights", "scores"))
