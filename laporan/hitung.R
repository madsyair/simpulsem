# Menghitung semua angka yang dipakai laporan langsung dari engine SimpulSEM.
# Jalankan dari akar repo: Rscript laporan/hitung.R
# Teks laporan mengambil angka dari laporan/data/hasil.rds, tidak mengetiknya.
suppressMessages(pkgload::load_all(".", quiet = TRUE))
set_language("id")
h <- list()
data <- seminr::corp_rep_data
data[data == -99] <- NA
butir <- function(awalan, n) paste0(awalan, "_", seq_len(n))
konstruk <- function(nama, indikator, mode = "reflective") list(name = nama, mode = mode, indicators = indikator)
dasar <- list(
  konstruk("QUAL", butir("qual", 8), "formative"), konstruk("PERF", butir("perf", 5), "formative"),
  konstruk("CSOR", butir("csor", 5), "formative"), konstruk("ATTR", butir("attr", 3), "formative"),
  konstruk("COMP", butir("comp", 3)), konstruk("LIKE", butir("like", 3)), konstruk("CUSA", "cusa"), konstruk("CUSL", butir("cusl", 3))
)
penggerak <- c("QUAL", "PERF", "CSOR", "ATTR")
jalur <- c(lapply(penggerak, c, "COMP"), lapply(penggerak, c, "LIKE"),
           list(c("COMP", "CUSA"), c("LIKE", "CUSA"), c("COMP", "CUSL"), c("LIKE", "CUSL"), c("CUSA", "CUSL")))
model <- pls_model(dasar, jalur)
h$n <- nrow(data)
h$waktu_estimasi <- system.time(fit <- estimate_pls(data, model))[["elapsed"]]
h$iterasi <- fit$iterations
h$waktu_bootstrap <- system.time(boot <- bootstrap_pls(fit, 5000, seed = 123))[["elapsed"]]
h$gagal <- boot[c("failed", "inadmissible", "improper")]
kelompok <- list(name = "servicetype", values = data$servicetype, first = "1", second = "2")
h$waktu_kelompok <- system.time(h$utama <- run_analysis(data, model, list(bootstrap = 5000, seed = 123, ipma = "1-7"), group = kelompok))[["elapsed"]]
moderasi <- pls_model(c(dasar, list(konstruk("SC", butir("switch", 4)))), c(jalur, list(c("SC", "CUSL"))), list(c("CUSA", "SC", "CUSL")))
h$moderasi <- run_analysis(data, moderasi, list(bootstrap = 5000, seed = 123))
reputasi <- pls_model(
  c(dasar, list(list(name = "REPU", mode = "reflective", components = c("COMP", "LIKE")))),
  c(lapply(penggerak, c, "REPU"), list(c("REPU", "CUSA"), c("REPU", "CUSL"), c("CUSA", "CUSL")))
)
h$higher <- run_analysis(data, reputasi, list(bootstrap = 5000, seed = 123))
reflektif <- pls_model(dasar[5:8], list(c("COMP", "CUSA"), c("LIKE", "CUSA"), c("COMP", "CUSL"), c("LIKE", "CUSL"), c("CUSA", "CUSL")))
h$plsc <- list(biasa = estimate_pls(data, reflektif), konsisten = estimate_pls(data, reflektif, consistent = TRUE))
plsc_boot <- bootstrap_pls(h$plsc$konsisten, 5000, seed = 123)$tables$paths
h$plsc_rinci <- list(
  paths = data.frame(parameter = plsc_boot$parameter, biasa = unname(parameter_groups(h$plsc$biasa)$paths), konsisten = plsc_boot$estimate, bawah = plsc_boot$lower, atas = plsc_boot$upper),
  reliabilitas = data.frame(konstruk = rownames(h$plsc$konsisten$reliability), h$plsc$konsisten$reliability, row.names = NULL)
)
h$plsc <- lapply(h$plsc, function(f) parameter_groups(f)$paths)

# Angka terbit sebagai pembanding (sumbernya di tests/testthat/test-published.R).
selisih <- function(butir, simpulsem, terbit) data.frame(butir, simpulsem = unname(simpulsem), terbit, selisih = round(unname(simpulsem), 3) - terbit)
p <- parameter_groups(fit)
h$banding <- list(
  jalur = selisih(names(p$paths), p$paths, c(.430, .295, .059, .086, .380, .117, .178, .167, .146, .436, .006, .344, .505)),
  r2 = selisih(c("COMP", "LIKE", "CUSA", "CUSL"), fit$r2[c("COMP", "LIKE", "CUSA", "CUSL")], c(.631, .558, .292, .562)),
  weight = selisih(model$measured$item[1:21], p$weights[1:21], c(.202, .041, .106, -.005, .160, .398, .229, .190, .468, .177, .194, .340, .199,
                                                                .306, .037, .406, .080, .416, .414, .201, .658))
)
fm <- estimate_pls(data, moderasi)
ist <- fm$model$interactions$term
h$banding$moderasi <- selisih(c("CUSA × SC → CUSL", "CUSA → CUSL", "f² interaksi", "Simple slope, SC −1 SD", "Simple slope, SC +1 SD"),
                              c(fm$paths[ist, "CUSL"], fm$paths["CUSA", "CUSL"], fm$f2[ist, "CUSL"], simple_slopes(fm)[c(1, 3)]), c(-.071, .467, .014, .538, .396))
m <- compare_groups(data, model, kelompok, list(bootstrap = 0))$micom
m <- m[match(c("ATTR", "COMP", "CSOR", "CUSA", "CUSL", "LIKE", "PERF", "QUAL"), m$construct), ]
h$banding$micom <- data.frame(
  konstruk = m$construct, c = m$c, c_terbit = c(.9930, .9982, .9851, 1, .9999, .9998, .9795, .9608),
  rerata = m$mean, rerata_terbit = c(-.0641, .0595, .0720, -.0967, -.0597, -.0542, -.0227, -.0098),
  varians = m$variance, varians_terbit = c(.1938, .1386, -.1025, .2331, -.0662, .0155, .0418, .1580)
)
b <- h$utama$tables$paths
h$banding$interval <- data.frame(
  jalur = paste(b$from, "→", b$to), bawah = b$lower, bawah_terbit = c(.299, .162, -.048, -.016, .246, -.022, .067, .044, .012, .316, -.100, .236, .420),
  atas = b$upper, atas_terbit = c(.558, .418, .164, .195, .500, .252, .284, .292, .279, .545, .114, .451, .584)
)
q <- h$utama$tables$prediction
q <- q[q$construct == "CUSL", ]
h$banding$prediksi <- data.frame(indikator = q$indicator, pls = q$rmse_pls, pls_terbit = c(1.300, 1.523, 1.531), lm = q$rmse_lm, lm_terbit = c(1.310, 1.542, 1.569))
# Mengapa interval dan RMSE hanya berdekatan dengan angka terbit? Dua dugaan diuji.
tarikan <- do.call(rbind, lapply(1:50, function(k) bootstrap_chunk(fit, k, 100, 123)))[, 1 + seq_along(p$paths)]
koreksi <- t(vapply(seq_along(p$paths), function(j) { # interval bias-corrected (Efron, 1987, tanpa acceleration)
  z0 <- qnorm(mean(tarikan[, j] < p$paths[j]))
  quantile(tarikan[, j], pnorm(2 * z0 + qnorm(c(.025, .975))), names = FALSE)
}, c(0, 0)))
i <- h$banding$interval
jauh <- function(bawah, atas) c(rerata = mean(abs(c(bawah - i$bawah_terbit, atas - i$atas_terbit))), terbesar = max(abs(c(bawah - i$bawah_terbit, atas - i$atas_terbit))))
benih_lain <- bootstrap_pls(fit, 5000, seed = 456)$tables$paths
h$uji_benih <- max(abs(c(benih_lain$lower - i$bawah, benih_lain$upper - i$atas)))
h$uji_interval <- rbind(percentile = jauh(i$bawah, i$atas), bias_corrected = jauh(koreksi[, 1], koreksi[, 2]))
terisi <- fit
terisi$raw <- impute_mean(fit$raw)
semua <- predict_pls(terisi, seed = 123)
semua <- semua[semua$construct == "CUSL", ]
h$uji_rmse <- cbind(h$banding$prediksi, pls_semua_sel = semua$rmse_pls, lm_semua_sel = semua$rmse_lm)
# Selisih terbesar terhadap cSEM untuk setiap skema dan metode.
h$banding$csem <- do.call(rbind, lapply(list(c("path", FALSE), c("factor", FALSE), c("centroid", FALSE), c("path", TRUE)), function(s) {
  cek <- crosscheck_csem(estimate_pls(data, if (s[2]) reflektif else model, s[1], as.logical(s[2])))
  data.frame(skema = s[1], metode = if (s[2]) "PLSc" else "PLS", selisih_maks = cek$max_difference)
}))
# Taraf dan daya pemeriksaan asumsi (F-19, F-20) pada data buatan yang hubungannya diketahui.
ulang_asumsi <- function(n, melengkung = 0, likert = FALSE, geser = 0, metode = 0, ulang = 600) {
  satu <- function() {
    a <- rnorm(n); b <- .4 * a + sqrt(1 - .16) * rnorm(n); bersama <- rnorm(n)
    y <- .4 * a + .3 * b + melengkung * (a^2 - 1) + .75 * rnorm(n); z <- .5 * y / sd(y) + sqrt(.75) * rnorm(n)
    ukur <- function(x, nama) {
      isi <- replicate(4, sqrt(1 - metode) * (.8 * as.numeric(scale(x)) + .6 * rnorm(n)) + sqrt(metode) * bersama)
      if (likert) isi[] <- as.numeric(cut(isi + geser, c(-Inf, -1.5, -.5, .5, 1.5, Inf)))
      stats::setNames(as.data.frame(isi), paste0(nama, 1:4))
    }
    f <- estimate_pls(cbind(ukur(a, "A"), ukur(b, "B"), ukur(y, "Y"), ukur(z, "Z")),
                      pls_model(lapply(c("A", "B", "Y", "Z"), function(k) konstruk(k, paste0(k, 1:4))), list(c("A", "Y"), c("B", "Y"), c("Y", "Z"))))
    c(lengkung = min(linearity_tests(f)) < LINEARITY_ALPHA, bias = common_method_warning(full_collinearity(f)))
  }
  rowMeans(replicate(ulang, satu()))
}
h$asumsi <- list(vif = full_collinearity(fit), p = linearity_tests(fit))
fit_sc <- estimate_pls(data, moderasi)
h$asumsi_sc <- list(vif = full_collinearity(fit_sc), r = stats::cor(construct_scores(fit_sc))["QUAL", "SC"])
# Responden yang jawabannya kebetulan sama pada kuesioner pendek (Periksa semuanya).
sama <- function(konstruk, geser, ulang = 500) {
  n <- replicate(ulang, {
    skor <- matrix(rnorm(300 * konstruk), 300) %*% chol(0.5 + diag(0.5, konstruk))
    isi <- 0.8 * skor[, rep(seq_len(konstruk), each = 3)] + 0.6 * rnorm(300 * 3 * konstruk) + geser
    isi <- matrix(cut(isi, c(-Inf, -1.5, -.5, .5, 1.5, Inf), labels = FALSE), 300)
    seragam <- apply(isi, 1, function(x) length(unique(x)) == 1)
    sum(duplicated(isi) & !seragam) # aturan app/js/checks.js
  })
  c(muncul = mean(n > 0), rata = mean(n))
}
# Simulasi panjang berjalan berdampingan; masing-masing menetapkan seed-nya sendiri, jadi angkanya tetap.
tugas_asumsi <- parallel::mcparallel({
  set.seed(1)
  asumsi <- list(
    lurus = ulang_asumsi(200), lurus_besar = ulang_asumsi(1000), likert = ulang_asumsi(200, likert = TRUE), timpang = ulang_asumsi(1000, likert = TRUE, geser = 1.5),
    lengkung = ulang_asumsi(200, melengkung = .2), lengkung_likert = ulang_asumsi(200, melengkung = .2, likert = TRUE),
    metode30 = ulang_asumsi(200, metode = .3), metode50 = ulang_asumsi(200, metode = .5)
  )
  list(asumsi = asumsi, ganda = list(empat = sama(4, 0), empat_timpang = sama(4, 1.5), dua = sama(2, 0), dua_timpang = sama(2, 1.5)))
})
# Analisis tambahan (F-21 sampai F-24), dengan pertanyaan global keempat konstruk formatif.
global <- lapply(dasar, function(k) if (k$mode == "formative") c(k, list(global = paste0(tolower(k$name), "_global"))) else k)
h$tambahan <- run_analysis(data, pls_model(global, jalur), list(bootstrap = 5000, seed = 123, ipma = "1-7", nca = "ce_fdh", copula = TRUE))[c("tables", "settings")]
# Gaussian copula pada data buatan: w prediktor kedua, e galat yang berkorelasi rho dengan prediktor.
simulasi_copula <- function(sebaran, ulang = 300, n = 1000, sampel = 100, ukur = identity) {
  satu <- function(rho) {
    z <- matrix(rnorm(3 * n), n)
    asli <- as.numeric(scale(sebaran(z[, 1])))
    p <- ukur(asli) # yang teramati; Y dibuat dari nilai aslinya
    w <- .4 * z[, 1] + sqrt(.84) * z[, 3]
    s <- cbind(P = (p - mean(p)) / sd(p), W = w)
    s <- cbind(s, Y = .5 * asli + .3 * w + .7 * (rho * z[, 1] + sqrt(1 - rho^2) * z[, 2]))
    b <- copula_regression(s, c("P", "W"), "P", "Y")
    if (rho) return(c(lm.fit(cbind(1, s[, 1:2]), s[, 3])$coefficients[[2]], b[["path"]]))
    suku <- replicate(sampel, copula_regression(s[sample.int(n, replace = TRUE), ], c("P", "W"), "P", "Y")[["term"]])
    abs(b[["term"]] / sd(suku)) > 1.96
  }
  c(rowMeans(replicate(ulang, satu(.5))), 100 * mean(replicate(ulang, satu(0))))
}
bentuk <- list("Gamma (sangat menceng)" = function(z) qgamma(pnorm(z), .5), "Eksponensial" = function(z) qexp(pnorm(z)),
               "Satu pertanyaan Likert" = function(z) as.numeric(cut(z, c(-Inf, -1.5, -.8, 0, .5, Inf))), "Normal" = identity)
tiga_butir <- function(x) rowMeans(replicate(3, as.numeric(cut(x + .5 * rnorm(length(x)), c(-Inf, -.8, -.4, .2, 1, Inf)))))
tugas_copula <- parallel::mcparallel({
  set.seed(2)
  hasil <- t(vapply(bentuk, simulasi_copula, numeric(3)))
  rbind(hasil, "Rata-rata tiga butir Likert" = simulasi_copula(function(z) qexp(pnorm(z)), ukur = tiga_butir))
})
# Perluasan 0.5.2 (F-25 sampai F-29).
lengkap <- list(bootstrap = 5000, seed = 123)
h$modmed <- h$moderasi$tables[c("moderated", "conditional")]
sc_awal <- pls_model(c(dasar, list(konstruk("SC", butir("switch", 4)))), c(jalur, list(c("SC", "CUSA"))), list(c("COMP", "SC", "CUSA")))
h$modmed_awal <- run_analysis(data, sc_awal, lengkap)$tables[c("moderated", "conditional")]
# Tiga model yang dibandingkan di studi kasus SmartPLS 4.
pesaing <- list(
  "Model 2" = pls_model(dasar, c(jalur, lapply(penggerak, c, "CUSA"))),
  "Model 3" = pls_model(dasar, c(jalur, lapply(penggerak, c, "CUSA"), lapply(penggerak, c, "CUSL")))
)
h$pesaing <- run_analysis(data, model, lengkap, rivals = pesaing)$tables[c("bic", "rivals")]
operator <- list(name = "serviceprovider", values = data$serviceprovider, groups = c("1", "2", "3"))
h$operator <- run_analysis(data, model, lengkap, group = operator)$tables[c("group_omnibus", "group_paths", "group_micom")]
h$ukuran_operator <- table(factor(data$serviceprovider, 1:3))
# Ilustrasi interaksi tiga arah: tidak ada hipotesis di baliknya.
tiga <- pls_model(c(dasar, list(konstruk("SC", butir("switch", 4)))), c(jalur, list(c("SC", "CUSL"))),
                  list(c("CUSA", "SC", "CUSL"), c("CUSA", "LIKE", "CUSL"), c("SC", "LIKE", "CUSL"), c("CUSA", "SC", "CUSL", "LIKE")))
h$tiga <- run_analysis(data, tiga, lengkap)[c("tables", "findings")]
# PLSc dengan interaksi dan higher-order construct, terhadap nilai populasi dan PLS biasa.
pulih <- function(n = 50000) {
  laten <- matrix(rnorm(2 * n), n) %*% chol(matrix(c(1, .3, .3, 1), 2))
  y <- .4 * laten[, 1] + .3 * laten[, 2] + .2 * (laten[, 1] * laten[, 2] - .3) + .1 * (laten[, 1]^2 - 1)
  laten <- cbind(laten, y + rnorm(n, sd = sqrt(1 - var(y))))
  isi <- as.data.frame(.8 * laten[, rep(1:3, each = 3)] + .6 * rnorm(9 * n))
  names(isi) <- c(paste0("x", 1:3), paste0("w", 1:3), paste0("y", 1:3))
  m <- pls_model(list(konstruk("X", paste0("x", 1:3)), konstruk("W", paste0("w", 1:3)), konstruk("Y", paste0("y", 1:3))), list(c("X", "Y"), c("W", "Y")),
                 list(c("X", "W", "Y"), c("X", "X", "Y")))
  f <- lapply(c(FALSE, TRUE), function(k) estimate_pls(isi, m, consistent = k)$paths[1:5, "Y"])
  istilah <- c("X", "W", "X \u00d7 W", "X\u00b2")
  data.frame(istilah, benar = c(.4, .3, .2, .1), pls = f[[1]][istilah], plsc = f[[2]][istilah], row.names = NULL)
}
set.seed(3)
h$pulih <- pulih()
orde <- function(mode, konsisten) {
  m <- pls_model(c(dasar, list(list(name = "REPU", mode = mode, components = c("COMP", "LIKE")))),
                 c(lapply(penggerak, c, "REPU"), list(c("REPU", "CUSA"), c("REPU", "CUSL"), c("CUSA", "CUSL"))))
  f <- estimate_pls(data, m, consistent = konsisten)
  c(f$paths[cbind(c(penggerak, "REPU", "REPU", "CUSA"), c(rep("REPU", 4), "CUSA", "CUSL", "CUSL"))], f$r2[["REPU"]])
}
h$orde <- data.frame(jalur = c(paste(penggerak, "\u2192 REPU"), "REPU \u2192 CUSA", "REPU \u2192 CUSL", "CUSA \u2192 CUSL", "R\u00b2 REPU"),
                     reflektif = orde("reflective", FALSE), reflektif_plsc = orde("reflective", TRUE),
                     formatif = orde("formative", FALSE), formatif_plsc = orde("formative", TRUE))
h$daya_tiga <- THREE_WAY_POWER
selesai <- parallel::mccollect(list(tugas_asumsi, tugas_copula))
gagal <- vapply(selesai, function(x) is.null(x) || inherits(x, "try-error"), NA)
if (any(gagal)) stop("Simulasi asumsi atau copula gagal: ", paste(unlist(selesai[gagal]), collapse = " "))
h$asumsi_simulasi <- selesai[[1]]$asumsi
h$ganda <- selesai[[1]]$ganda
hasil <- selesai[[2]]
h$copula_simulasi <- data.frame(sebaran = rownames(hasil), biasa = hasil[, 1], terkoreksi = hasil[, 2], salah = hasil[, 3], row.names = NULL)
h$plsc_simulasi <- utils::read.csv("laporan/data/plsc_simulasi.csv") # dibuat laporan/simulasi-plsc.R
h$plsc_ulang <- utils::read.csv("laporan/data/plsc_simulasi_ulang.csv") # simulasi ulang, aturannya di ADR-013
h$plsc_lolos <- all(h$plsc_ulang$plsc >= 3 & h$plsc_ulang$plsc <= 7)
h$kelompok_simulasi <- utils::read.csv("laporan/data/kelompok_simulasi.csv") # dibuat laporan/simulasi-kelompok.R
h$ukuran_kelompok <- c("1" = sum(data$servicetype == 1), "2" = sum(data$servicetype == 2))
source("laporan/modular.R")
h$modular <- ukur_modular()
h$versi <- ENGINE_VERSION
h$r <- R.version.string
h$inti <- parallel::detectCores()
# Galat prediksi per responden dapat dibalik menjadi jawaban asli, jadi tidak boleh ikut disimpan (DATA.md).
buang_galat <- function(x) {
  attr(x, "losses") <- NULL
  if (is.list(x)) for (i in seq_along(x)) if (!is.null(x[[i]])) x[[i]] <- buang_galat(x[[i]])
  x
}
h <- buang_galat(h)
saveRDS(h, "laporan/data/hasil.rds", version = 2)
str(h, max.level = 2, give.attr = FALSE)
