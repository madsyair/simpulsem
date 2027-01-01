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
  low <- redundancy_status(table) != ""
  turned <- table$reversed & !is.na(table$reversed)
  limit <- number_text(REDUNDANCY_GOOD)
  named <- function(rows) paste0("\"", table$construct[rows], "\" (", number_text(table$estimate[rows]), ")", collapse = ", ")
  text <- c(
    if (any(low)) {
      say("Below %s: %s. The indicators may miss part of the concept, or the overall question asks something else.",
          "Di bawah %s: %s. Indikatornya mungkin belum mencakup seluruh konsep, atau pertanyaan globalnya menanyakan hal lain.", limit, named(low))
    },
    if (any(!low)) {
      say("At least %s: %s. The indicators cover the concept well.", "Paling sedikit %s: %s. Indikatornya mencakup konsep itu dengan baik.", limit, named(!low))
    },
    if (any(turned)) {
      say("The overall question runs opposite to the construct for %s. Check whether it needs to be reversed.",
          "Arah pertanyaan global berlawanan dengan konstruknya pada %s. Periksa apakah skornya perlu dibalik.", quote_list(table$construct[turned]))
    }
  )
  list(finding(if (any(low | turned)) "warn" else "ok", say("Convergent validity of formative constructs", "Validitas konvergen konstruk formatif"),
               paste(text, collapse = " "), "redundancy"))
}

redundancy_module <- function() {
  module("redundancy", "measurement", tables = redundancy_tables, data = redundancy_data, findings = judge_redundancy, needs = "weights",
         statuses = function(result) if (is.null(result$redundancy)) list() else list(redundancy = list(estimate = redundancy_status(result$redundancy))))
}
