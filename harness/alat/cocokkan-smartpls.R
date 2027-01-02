# Mencocokkan engine dengan file hasil SmartPLS milik pengguna.
# Jalankan dari akar repo: Rscript harness/alat/cocokkan-smartpls.R [folder bahan]
# Bawaan: folder `bahan` di sebelah repo, atau variabel SIMPULSEM_BAHAN.
suppressMessages(pkgload::load_all(".", quiet = TRUE))
set_language("id")
folder <- c(commandArgs(TRUE), Sys.getenv("SIMPULSEM_BAHAN", "../bahan"))[1]
data <- read.csv2(file.path(folder, "reputasi.csv"), fileEncoding = "UTF-8-BOM")
data[data == -99] <- NA
butir <- function(awalan, n) paste0(awalan, "_", seq_len(n))
k <- function(nama, indikator, mode = "reflective") list(name = nama, mode = mode, indicators = indikator)
formatif <- list(k("QUAL", butir("qual", 8), "formative"), k("PERF", butir("perf", 5), "formative"),
                 k("CSOR", butir("csor", 5), "formative"), k("ATTR", butir("attr", 3), "formative"))
reflektif <- list(k("COMP", butir("comp", 3)), k("LIKE", butir("like", 3)), k("CUSA", "cusa"), k("CUSL", butir("cusl", 3)))
sc <- list(k("SC", butir("switch", 4)))
awal <- c("QUAL", "PERF", "CSOR", "ATTR")
inti <- list(c("COMP", "CUSA"), c("LIKE", "CUSA"), c("COMP", "CUSL"), c("LIKE", "CUSL"), c("CUSA", "CUSL"))
penuh <- c(lapply(awal, c, "COMP"), lapply(awal, c, "LIKE"), inti)
hasil <- function(nama, kami, mereka, batas) {
  selisih <- max(abs(unname(kami) - mereka))
  cat(sprintf("%-6s %-62s selisih %.2g (batas %.2g)\n", if (selisih <= batas) "cocok" else "BEDA", nama, selisih, batas))
}

# 1. Skor konstruk, casewise deletion. File itu membakukan dengan pembagi n.
terbit <- read.csv2(file.path(folder, "crp-skor.csv"), dec = ".", fileEncoding = "UTF-8-BOM")
skor <- construct_scores(estimate_pls(data, pls_model(reflektif, inti), missing = "casewise"))
hasil("skor konstruk, 336 responden", skor[, names(terbit)] * sqrt(336 / 335), as.matrix(terbit), 1e-8)

# 2. Moderasi dan simple slopes, factor scheme (simple-slopes-significance.xlsx).
m <- run_analysis(data, pls_model(c(reflektif, sc), c(inti, list(c("SC", "CUSL"))), list(c("CUSA", "SC", "CUSL"))), list(scheme = "factor", bootstrap = 2000))
hasil("koefisien jalur moderasi", m$tables$paths$estimate[1:6],
      c(0.161973459525514, 0.423951302833396, -0.0167603454143465, 0.319514155880456, 0.462712356881953, 0.0724151860301351), 1e-6)
hasil("simple slopes", m$tables$slopes$estimate, c(0.534566846892079, 0.462712356881953, 0.390857866871827), 2e-4)

# 3. cIPMA (cipma-template.xlsx, lembar Corporate reputation).
fit <- estimate_pls(data, pls_model(c(formatif, reflektif), penuh))
peta <- ipma_analysis(fit, "1-7")
baris <- peta$table[peta$table$target == "CUSL", ]
baris <- baris[match(c("COMP", "CUSA", "LIKE"), baris$construct), ]
hasil("cIPMA: importance", baris$importance, c(0.095, 0.608, 0.531), 5e-4)
hasil("cIPMA: performance", baris$performance, c(67.725, 74.004, 57.541), 5e-4)
di_bawah <- vapply(c("COMP", "CUSA"), function(x) {
  nca_below(peta$scores[, x], nca_required(nca_layout(peta$scores[, x]), peta$scores[, "CUSL"], "cr_fdh", 80))
}, 0)
hasil("cIPMA: responden di bawah tingkat yang diperlukan", di_bawah, c(1.163, 6.105), 5e-4)

# 4. Acuan 0.5.2: index of moderated mediation (moderated-mediation.xlsx, contoh 1). Hasil kali koefisien di setiap sampel bootstrap.
mm <- estimate_pls(data, pls_model(c(formatif, reflektif, sc), c(penuh, list(c("SC", "CUSA"))), list(c("COMP", "SC", "CUSA"))))
indeks <- function(fit) {
  p <- fit$paths
  p[grep("^COMP . SC$", rownames(p)), "CUSA"] * p["CUSA", "CUSL"]
}
hasil("index of moderated mediation, contoh 1", indeks(mm), 0.029, 5e-4)

# 5. Acuan 0.5.2: BIC untuk CUSL (studi kasus bab 6, Exhibit A6.12).
# BIC = n ln(SSE / n) + k ln(n), SSE = (1 - R2)(n - 1), k = banyaknya prediktor + 1.
# Model 2 menambah jalur keempat driver ke CUSA; Model 3 ke CUSA dan CUSL.
bic <- function(tambahan) {
  paths <- c(penuh, unlist(lapply(tambahan, function(tujuan) lapply(awal, c, tujuan)), recursive = FALSE))
  f <- estimate_pls(data, pls_model(c(formatif, reflektif), paths))
  n <- nrow(data)
  n * log((1 - f$r2[["CUSL"]]) * (n - 1) / n) + (sum(vapply(paths, function(p) p[2] == "CUSL", TRUE)) + 1) * log(n)
}
nilai <- c(bic(NULL), bic("CUSA"), bic(c("CUSA", "CUSL")))
hasil("BIC tiga model", nilai, c(-261.602, -261.603, -245.038), 5e-4)
bobot <- exp(-(nilai - min(nilai)) / 2)
hasil("Akaike weights (%)", 100 * bobot / sum(bobot), c(49.98, 50.01, 0.01), 0.02)
