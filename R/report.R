#' Menulis satu bagian hasil sebagai Markdown
#'
#' Dipakai di laporan Quarto dan R Markdown yang diunduh dari aplikasi, di chunk
#' dengan `results = "asis"`. Temuan dan tabelnya sama dengan di layar.
#'
#' @param result Hasil [run_analysis()].
#' @param stage `"solution"`, `"measurement"`, `"structural"`, `"models"`, `"groups"`, atau
#'   `"limits"`.
#' @return Teks Markdown, tanpa dicetak; juga ditulis ke keluaran.
#' @examples
#' contoh <- example_survey(100)
#' hasil <- run_analysis(contoh$data, contoh$model, list(bootstrap = 0))
#' report_section(hasil, "structural")
#' @export
report_section <- function(result, stage) {
  check_choice(stage, say("The section", "Bagian"), c("solution", "measurement", "structural", "models", "groups", "limits"))
  findings <- Filter(function(f) f$stage == stage, result$findings)
  tables <- Filter(function(table) table$stage == stage, display_tables(result$tables, result$statuses))
  status <- c(bad = say("Fix", "Perbaiki"), warn = say("Review", "Tinjau"), ok = say("Good", "Memadai"), info = say("Note", "Catatan"))
  lines <- c(
    vapply(findings, function(f) sprintf("- **%s: %s.** %s", status[[f$status]], markdown(f$title), markdown(f$text)), ""),
    unlist(lapply(tables, function(table) c("", paste("###", table$title), "", markdown(table$note), "", markdown_table(table, status))))
  )
  text <- paste0(paste(lines, collapse = "\n"), "\n")
  cat("\n", text, "\n", sep = "")
  invisible(text)
}

# Karakter yang punya arti di Markdown ditulis apa adanya; baris baru di dalam nama tidak boleh memulai judul atau blok.
markdown <- function(text) gsub("([\\\\`*_{}|<>$\\[\\]])", "\\\\\\1", gsub("[[:space:]]+", " ", text), perl = TRUE)

markdown_table <- function(table, status) {
  cells <- Map(function(values, type, flags) {
    text <- switch(type,
      number = number_text(as.numeric(values)),
      percent = ifelse(is.na(values), "\u2013", number_text(as.numeric(values), 1)),
      p = ifelse(!is.na(values) & values < 0.001, paste0("\\< ", number_text(0.001)), number_text(as.numeric(values))),
      markdown(ifelse(is.na(values), "\u2013", as.character(values)))
    )
    ifelse(flags == "", text, sprintf("%s (%s)", text, tolower(status[flags])))
  }, table$values, table$types, table$flags)
  row <- function(x) paste("|", paste(x, collapse = " | "), "|")
  c(row(markdown(table$labels)), row(ifelse(table$types == "text", ":---", "---:")),
    vapply(seq_along(cells[[1]]), function(k) row(vapply(cells, `[`, "", k)), ""))
}
