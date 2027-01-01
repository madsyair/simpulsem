# Modul redundancy analysis (F-23): validitas konvergen konstruk formatif.

redundancy_tables <- function() {
  list(redundancy = list(
    title = "Redundancy analysis",
    note = say(
      paste(
        "How strongly the formative indicators together relate to one overall question about the same concept. At least 0.708 means they explain half of",
        "its variance. Adjusted R\u00b2 corrects for the number of indicators in small samples."
      ),
      paste(
        "Seberapa kuat indikator formatif bersama-sama terkait dengan satu pertanyaan keseluruhan tentang konsep yang sama. Nilai paling sedikit 0,708",
        "berarti indikator itu menjelaskan separuh variansnya. Adjusted R\u00b2 mengoreksi banyaknya indikator pada sampel kecil."
      )
    ),
    columns = list(
      construct = construct_column(), global = column(say("Overall question", "Pertanyaan global"), "text"), estimate = column(say("Coefficient", "Koefisien")),
      lower = column(say("Lower bound", "Batas bawah")), upper = column(say("Upper bound", "Batas atas")),
      r2 = column("R\u00b2"), adjusted = column("Adjusted R\u00b2"), n = column(say("Respondents", "Responden"), "count")
    )
  ))
}

redundancy_data <- function(result) {
  table <- result$redundancy
  if (is.null(table)) return(list())
  table$reversed <- NULL
  if (all(is.na(table$lower))) table$lower <- table$upper <- NULL
  list(redundancy = table)
}

redundancy_status <- function(table) ifelse(is.na(table$estimate), "warn", low_status(table$estimate, REDUNDANCY_GOOD))

judge_redundancy <- function(result) {
  table <- result$redundancy
  if (is.null(table)) return(list())
  unknown <- is.na(table$estimate)
  low <- !unknown & redundancy_status(table) != ""
  high <- !unknown & !low
  # Pada sampel kecil, koefisien yang tinggi dapat berasal dari banyaknya indikator.
  shaky <- high & (is.na(table$adjusted) | table$adjusted < REDUNDANCY_ADJUSTED)
  turned <- table$reversed & !is.na(table$reversed)
  limit <- number_text(REDUNDANCY_GOOD)
  named <- function(rows) paste0("\"", table$construct[rows], "\" (", number_text(table$estimate[rows]), ")", collapse = ", ")
  text <- c(
    if (any(unknown)) {
      say("Could not be calculated for %s: too few respondents answered the overall question.",
          "Tidak dapat dihitung untuk %s: terlalu sedikit responden yang menjawab pertanyaan globalnya.", quote_list(table$construct[unknown]))
    },
    if (any(low)) {
      say("Below %s: %s. The indicators may miss part of the concept, or the overall question asks something else.",
          "Di bawah %s: %s. Indikatornya mungkin belum mencakup seluruh konsep, atau pertanyaan globalnya menanyakan hal lain.", limit, named(low))
    },
    if (any(high & !shaky)) {
      say("At least %s: %s. The indicators cover the concept well.", "Paling sedikit %s: %s. Indikatornya mencakup konsep itu dengan baik.", limit, named(high & !shaky))
    },
    if (any(shaky)) {
      say("At least %s, but not convincing yet: %s. The sample is small for the number of indicators (see adjusted R\u00b2).",
          "Paling sedikit %s, tetapi belum meyakinkan: %s. Sampelnya kecil untuk banyaknya indikator (lihat adjusted R\u00b2).", limit, named(shaky))
    },
    if (any(turned)) {
      say("The overall question runs opposite to the construct for %s. Check whether it needs to be reversed.",
          "Arah pertanyaan global berlawanan dengan konstruknya pada %s. Periksa apakah skornya perlu dibalik.", quote_list(table$construct[turned]))
    }
  )
  list(finding(if (any(unknown | low | shaky | turned)) "warn" else "ok", say("Convergent validity of formative constructs", "Validitas konvergen konstruk formatif"),
               paste(text, collapse = " "), "redundancy"))
}

redundancy_module <- function() {
  module("redundancy", "measurement", tables = redundancy_tables, data = redundancy_data, findings = judge_redundancy, needs = "weights",
         statuses = function(result) if (is.null(result$redundancy)) list() else list(redundancy = list(estimate = redundancy_status(result$redundancy))))
}
