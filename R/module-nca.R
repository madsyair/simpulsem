# Modul NCA (F-21): syarat yang harus ada, tingkat yang diperlukan, dan gabungannya
# dengan IPMA (cIPMA).

nca_tables <- function() {
  pair <- list(target = column(say("Target construct", "Konstruk tujuan"), "text"), construct = column(say("Condition", "Syarat"), "text"))
  levels <- stats::setNames(lapply(NCA_LEVELS, function(level) column(paste0(level, "%"))), paste0("l", NCA_LEVELS))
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
      columns = c(pair, list(effect = column("Effect size d"), p = column("p value", "p"), accuracy = column("Ceiling accuracy (%)")))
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
          "IPMA and NCA together. Needed level: the lowest score of the condition, on the 0 to 100 scale, with which the target can reach the level you",
          "chose. A dash means no minimum, or that no respondent reached that target level."
        ),
        paste(
          "IPMA dan NCA digabung. Tingkat yang diperlukan: skor syarat terendah, pada skala 0 sampai 100, yang masih memungkinkan tujuan mencapai",
          "sasaran yang Anda pilih. Tanda strip berarti tidak ada batas minimum, atau tidak ada responden yang mencapai sasaran itu."
        )
      ),
      columns = c(pair, list(
        importance = column("Importance"), performance = column("Performance"),
        necessary = column(say("Necessary", "Harus ada"), "text"), needed = column(say("Needed level", "Tingkat yang diperlukan")),
        below = column(say("Respondents below it (%)", "Responden di bawahnya (%)"))
      ))
    )
  )
}

nca_data <- function(result) {
  nca <- result$nca
  if (is.null(nca$table)) return(list())
  map <- nca$map
  if (!is.null(map)) map$necessary <- ifelse(map$necessary, say("Yes", "Ya"), say("No", "Tidak"))
  # Di kolom tingkat, NA berarti tanpa batas minimum.
  list(nca = nca$table, nca_levels = nca$levels, nca_below = nca$below, cipma = map)
}

judge_nca <- function(result) {
  nca <- result$nca
  title <- "Necessary conditions (NCA)"
  if (is.null(nca)) return(list())
  if (isTRUE(nca$reason)) return(list(finding("info", say("NCA is not available", "NCA tidak tersedia"), nca_reason(result$fit))))
  skipped <- if (length(nca$negative)) {
    say("Not included because an indicator weight is negative: %s. A high score would then not mean high answers.",
        "Tidak disertakan karena ada weight indikator yang negatif: %s. Skor yang tinggi jadi tidak berarti jawaban yang tinggi.", quote_list(nca$negative))
  }
  if (is.null(nca$table)) return(list(finding("warn", title, skipped)))
  if (!result$sound) return(if (!is.null(skipped)) list(finding("warn", title, skipped, "nca")) else list())
  necessary <- nca$table[nca_necessary(nca$table), ]
  text <- if (nrow(necessary)) {
    pairs <- split(necessary, factor(necessary$target, unique(necessary$target)))
    say("%s. Without enough of these, a high target does not occur in your data, whatever the other constructs are. Having them is no guarantee.",
        "%s. Tanpa tingkat yang cukup pada konstruk itu, tujuan yang tinggi tidak muncul di data Anda, apa pun nilai konstruk lainnya. Memilikinya bukan jaminan.",
        paste(vapply(pairs, function(rows) {
          say("Needed for \"%s\": %s", "Harus ada untuk \"%s\": %s", rows$target[1],
              paste0("\"", rows$construct, "\" (d = ", number_text(rows$effect), ", ", p_equation(rows$p), ")", collapse = ", "))
        }, ""), collapse = "; "))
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
      say("For a target level of %s out of 100: %s.", "Untuk sasaran %s dari 100: %s.", goal,
          paste(sprintf(say("\"%s\" must be at least %s before \"%s\" can reach it, and %s%% of respondents are below that",
                            "\"%s\" harus paling sedikit %s supaya \"%s\" dapat mencapainya, dan %s%% responden masih di bawah itu"),
                        urgent$construct, number_text(urgent$needed, 0), urgent$target, number_text(urgent$below, 0)), collapse = "; "))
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
