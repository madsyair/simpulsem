# Membuktikan bahwa angka versi lama tidak berubah.
# 1. git worktree add ../simpulsem-lama v0.5.1      (atau commit lain)
# 2. Rscript harness/alat/identik.R ../simpulsem-lama .
# 3. git worktree remove ../simpulsem-lama
# Tabel baru di versi baru dilewati; semua tabel lama harus sama persis.
folder <- commandArgs(TRUE)
if (length(folder) != 2) stop("Beri dua folder: versi lama dan versi baru.")
hitung <- function(akar) {
  berkas <- tempfile(fileext = ".rds")
  kode <- tempfile(fileext = ".R")
  writeLines(c(
    sprintf("suppressMessages(pkgload::load_all(%s, quiet = TRUE)); set_language('en')", deparse(normalizePath(akar, "/"))),
    "contoh <- example_survey(200); data <- contoh$data; data[3, 1] <- NA",
    "pengaturan <- list(list(bootstrap = 300), list(bootstrap = 300, missing = 'casewise', scheme = 'factor'), list(bootstrap = 300, consistent = TRUE),",
    "  list(bootstrap = 0, ipma = '1-7'), list(bootstrap = 200, ipma = 'data', nca = 'ce_fdh', copula = TRUE))",
    "kelompok <- list(name = 'g', values = rep(c('a', 'b'), length.out = nrow(data)), first = 'a', second = 'b')",
    "hasil <- lapply(pengaturan, function(s) lapply(list(NULL, kelompok), function(g) run_analysis(data, contoh$model, s, group = g)[c('tables', 'answers')]))",
    sprintf("saveRDS(hasil, %s)", deparse(gsub("\\\\", "/", berkas)))
  ), kode)
  if (system2("Rscript", shQuote(kode)) != 0) stop("Gagal menghitung di ", akar)
  readRDS(berkas)
}
lama <- hitung(folder[1])
baru <- hitung(folder[2])
beda <- 0
for (i in seq_along(lama)) for (j in 1:2) {
  isi <- Filter(Negate(is.null), lama[[i]][[j]]$tables)
  for (nama in names(isi)) if (!identical(isi[[nama]], baru[[i]][[j]]$tables[[nama]])) {
    beda <- beda + 1
    cat("BEDA: pengaturan", i, if (j == 1) "tanpa kelompok" else "dengan kelompok", "tabel", nama, "\n")
  }
  if (!identical(lama[[i]][[j]]$answers, baru[[i]][[j]]$answers)) cat("Catatan: kalimat jawaban berubah pada pengaturan", i, "\n")
}
cat(if (beda) paste(beda, "tabel berbeda") else "Semua tabel lama sama persis", "\n")
quit(status = as.integer(beda > 0))
