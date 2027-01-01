# Menulis project SimpulSEM model reputasi untuk dipotret aplikasinya.
suppressMessages(pkgload::load_all(".", quiet = TRUE))
data <- seminr::corp_rep_data
model <- function(moderasi) {
  butir <- function(a, n) paste0(a, "_", seq_len(n))
  k <- function(nama, ind, mode = "reflective") list(name = nama, mode = mode, indicators = as.list(ind), x = 0, y = 0)
  semua <- list(k("QUAL", butir("qual", 8), "formative"), k("PERF", butir("perf", 5), "formative"), k("CSOR", butir("csor", 5), "formative"),
                k("ATTR", butir("attr", 3), "formative"), k("COMP", butir("comp", 3)), k("LIKE", butir("like", 3)), k("CUSA", "cusa"), k("CUSL", butir("cusl", 3)))
  awal <- c("QUAL", "PERF", "CSOR", "ATTR")
  jalur <- c(lapply(awal, function(a) list(a, "COMP")), lapply(awal, function(a) list(a, "LIKE")),
             list(list("COMP", "CUSA"), list("LIKE", "CUSA"), list("COMP", "CUSL"), list("LIKE", "CUSL"), list("CUSA", "CUSL")))
  if (!moderasi) return(list(constructs = semua, paths = jalur, interactions = list()))
  list(constructs = c(semua, list(k("SC", butir("switch", 4)))), paths = c(jalur, list(list("SC", "CUSL"))), interactions = list(list("CUSA", "SC", "CUSL")))
}
tulis <- function(moderasi, berkas) {
  isi <- list(format = 3, raw = lapply(data, as.list), codes = "-99", keptCodes = list(), answers = structure(list(), names = character(0)), categories = structure(list(), names = character(0)),
              comparison = if (moderasi) NULL else list(column = "servicetype", first = "1", second = "2"), manual = FALSE, model = model(moderasi),
              settings = list(scheme = "path", consistent = FALSE, missing = "mean", bootstrap = 5000, level = 0.95, seed = 123, ipma = if (moderasi) "none" else "1-7"))
  writeLines(jsonlite::toJSON(isi, auto_unbox = TRUE, null = "null"), berkas)
}
folder <- Sys.getenv("SIMPULSEM_TMP", "/tmp") # sama dengan laporan/potret.mjs
tulis(FALSE, file.path(folder, "rep.json")); tulis(TRUE, file.path(folder, "mod.json"))
write.csv(data, file.path(folder, "rep.csv"), row.names = FALSE)
