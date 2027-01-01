# Modul IPMA (F-14): menyajikan dan menilai hasil ipma_analysis().

ipma_tables <- function() {
  list(ipma = list(
    title = "Importance-performance map (IPMA)",
    note = say(
      paste("Importance: the predicted change in the target score when the construct score is 1 point higher",
            "(unstandardized total effect, so it differs from the Total effects table).",
            "Performance: the average score on a scale of 0 to 100. These are associations in your data, not guaranteed effects of an action."),
      paste("Importance: perubahan skor tujuan menurut model bila skor konstruk itu 1 poin lebih tinggi (unstandardized",
            "total effect, jadi berbeda dari tabel Total effects).",
            "Performance: rata-rata skor pada skala 0 sampai 100. Angka ini adalah hubungan di data Anda, bukan jaminan hasil suatu tindakan.")
    ),
    columns = list(target = column(say("Target construct", "Konstruk tujuan"), "text"), construct = construct_column(),
                   importance = column("Importance"), performance = column("Performance"))
  ))
}

# Konstruk yang lebih penting tetapi performance-nya lebih rendah dari rata-rata.
# Hanya hubungan positif yang dihitung: pada hubungan negatif, skor yang lebih
# tinggi justru terkait skor tujuan yang lebih rendah. Bila ada bootstrap, total
# effect-nya juga harus signifikan.
ipma_priorities <- function(table, bootstrap = NULL) {
  averages <- ipma_averages(table)
  total <- bootstrap$tables$total
  certain <- is.null(total) | !includes_zero(total)[match(path_label(table$construct, table$target), total$parameter)]
  table$eligible <- table$importance > 0 & certain
  priority <- lapply(split(table, factor(table$target, unique(table$target))), function(rows) {
    average <- averages[averages$target == rows$target[1], ]
    rows$construct[rows$eligible & rows$importance > average$importance & rows$performance < average$performance]
  })
  named <- priority[lengths(priority) > 0]
  if (!length(named)) {
    return(say("No construct with a clear positive total effect is both more important and lower in performance than average.",
               "Tidak ada konstruk dengan total effect positif yang jelas yang sekaligus lebih penting dan lebih rendah performance-nya dari rata-rata."))
  }
  say("More important than average but performing below average: %s. These are the first candidates to discuss for improvement.",
      "Lebih penting dari rata-rata tetapi performance-nya di bawah rata-rata: %s. Inilah kandidat pertama untuk dibahas perbaikannya.",
      paste(sprintf("%s (%s %s)", vapply(named, quote_list, ""), say("for", "untuk"), quote_each(names(named))), collapse = "; "))
}

ipma_notes <- function(ipma) {
  c(
    if (ipma$scale == "data") {
      say(paste("The 0 to 100 scale uses the lowest and highest answers in your data.",
                "If nobody chose the ends of the scale, choose the answer scale in the settings."),
          paste("Skala 0 sampai 100 memakai jawaban terendah dan tertinggi di data Anda.",
                "Bila tidak ada yang memilih ujung skala, pilih skala jawabannya di pengaturan."))
    },
    if (length(ipma$blank)) {
      say("No answer scale is filled in under Variables for %s, so the range in the data was used.",
          "Skala jawaban di tabel Variabel belum diisi untuk %s, jadi dipakai rentang di data.", quote_list(ipma$blank))
    },
    if (length(ipma$own)) {
      say("These indicators go beyond the chosen scale, so the range in the data was used: %s.",
          "Indikator ini melampaui skala yang dipilih, jadi dipakai rentang di data: %s.", quote_list(ipma$own))
    },
    if (length(ipma$negative)) {
      say("Not included because an indicator weight is negative: %s. Check the direction of its indicators, or remove an indicator whose weight is not significant.",
          "Tidak disertakan karena ada weight indikator yang negatif: %s. Periksa arah indikatornya, atau hapus indikator yang weight-nya tidak signifikan.",
          quote_list(ipma$negative))
    }
  )
}

judge_ipma <- function(result) {
  ipma <- result$ipma
  if (is.null(ipma)) {
    reason <- if (!identical(result$ipma_scale %||% "none", "none")) ipma_reason(result$fit)
    return(if (!is.null(reason)) list(finding("info", say("IPMA is not available", "IPMA tidak tersedia"), reason)) else list())
  }
  if (length(ipma$strays)) {
    return(list(finding("warn", say("IPMA is not shown", "IPMA tidak ditampilkan"), say(
      "A few answers lie outside the chosen scale in %s, which often means a typing error. Fix the data or choose another scale.",
      "Ada sedikit jawaban di luar skala yang dipilih pada %s, yang sering berarti salah ketik. Perbaiki datanya atau pilih skala lain.",
      quote_list(ipma$strays)
    ))))
  }
  text <- c(if (result$sound && nrow(ipma$table)) ipma_priorities(ipma$table, result$bootstrap), ipma_notes(ipma))
  list(finding(if (length(c(ipma$negative, ipma$own, ipma$blank))) "warn" else "info", "Importance-performance map (IPMA)",
               paste(text, collapse = " "), if (nrow(ipma$table)) "ipma"))
}

ipma_module <- function() {
  module("ipma", "structural", tables = ipma_tables, data = function(result) list(ipma = result$ipma$table),
         findings = judge_ipma, needs = c("weights", "scores"))
}
