# Galat tipe I istilah nonlinear pada PLSc (F-29), dibandingkan dengan PLS biasa pada data yang sama.
# Jalankan dari akar repo: Rscript laporan/simulasi-plsc.R [ulangan] [sampel bootstrap] [inti] [kondisi] [mulai]
# Bila [kondisi] diisi, hanya baris itu yang dihitung dan diperbarui di CSV.
# Argumen kelima, [mulai], melewati ulangan yang sudah dipakai: 1000 berarti data ulangan 1001 dan seterusnya.
# Hasilnya masuk plsc_simulasi_ulang.csv, terpisah dari simulasi pertama (rancangannya di ADR-013).
# Lamanya sekitar 30 menit dengan 10 inti, jadi terpisah dari hitung.R. Hasilnya dibaca hitung.R.
suppressMessages(pkgload::load_all(".", quiet = TRUE))
argumen <- as.integer(commandArgs(TRUE))
pilih <- function(k, bawaan) if (length(argumen) < k) bawaan else argumen[k]
ulangan <- pilih(1, 1000)
sampel <- pilih(2, 300)
inti <- pilih(3, max(1, parallel::detectCores() - 2))
mulai <- pilih(5, 0)
istilah <- list(
  "Interaksi dua arah" = list(c("X", "W", "Y")),
  "Quadratic effect" = list(c("X", "X", "Y")),
  "Interaksi tiga arah" = list(c("X", "W", "Y"), c("X", "Z", "Y"), c("W", "Z", "Y"), c("X", "W", "Y", "Z")),
  "Higher-order reflektif, interaksi" = list(c("X", "W", "Y")),
  "Higher-order formatif, interaksi" = list(c("X", "W", "Y"))
)
# Semua jalur linear benar, semua istilah nonlinear nol; prediktor berkorelasi 0,3.
buat_data <- function(n, loading, nama) {
  p <- length(nama) - 1
  laten <- matrix(rnorm(n * p), n) %*% chol(matrix(.3, p, p) + diag(.7, p))
  lurus <- drop(laten %*% c(.4, .3, .2)[seq_len(p)])
  laten <- cbind(laten, lurus + rnorm(n, sd = sqrt(max(.1, 1 - var(lurus)))))
  data <- do.call(cbind, lapply(seq_len(p + 1), function(j) loading * laten[, j] + matrix(rnorm(3 * n, sd = sqrt(1 - loading^2)), n)))
  stats::setNames(as.data.frame(data), unlist(lapply(nama, paste0, 1:3)))
}
# X adalah higher-order construct dari D1, D2, D3; istilah yang diuji tetap X x W.
buat_bertingkat <- function(n, loading, reflektif) {
  dimensi <- if (reflektif) {
    x <- rnorm(n)
    .8 * x + matrix(rnorm(3 * n, sd = .6), n)
  } else {
    d <- matrix(rnorm(3 * n), n) %*% chol(matrix(.3, 3, 3) + diag(.7, 3))
    x <- rowSums(d) / sqrt(4.8)
    d
  }
  w <- .3 * x + rnorm(n, sd = sqrt(.91))
  y <- .4 * x + .3 * w + rnorm(n, sd = sqrt(1 - .25 - .072))
  data <- do.call(cbind, lapply(list(dimensi[, 1], dimensi[, 2], dimensi[, 3], w, y), function(v) loading * v + matrix(rnorm(3 * n, sd = sqrt(1 - loading^2)), n)))
  stats::setNames(as.data.frame(data), unlist(lapply(c("D1", "D2", "D3", "W", "Y"), paste0, "_", 1:3)))
}
satu_kondisi <- function(jenis, n, loading) {
  nama <- if (jenis == "Interaksi tiga arah") c("X", "W", "Z", "Y") else c("X", "W", "Y")
  bertingkat <- startsWith(jenis, "Higher-order")
  reflektif <- grepl("reflektif", jenis)
  blok <- if (bertingkat) {
    c(lapply(c("D1", "D2", "D3", "W", "Y"), function(v) construct(v, paste0(v, "_", 1:3))),
      list(list(name = "X", mode = if (reflektif) "reflective" else "formative", components = c("D1", "D2", "D3"))))
  } else {
    lapply(nama, function(v) construct(v, paste0(v, 1:3)))
  }
  model <- pls_model(blok, lapply(setdiff(nama, "Y"), c, "Y"), istilah[[jenis]])
  suku <- utils::tail(model$interactions$term, 1)
  taksir <- function(data) {
    vapply(c(TRUE, FALSE), function(konsisten) {
      fit <- tryCatch(estimate_pls(data, model, consistent = konsisten), simpulsem_user_error = function(e) NULL)
      if (is.null(fit) || any(admissibility_checks(fit)[IMPOSSIBLE])) NA_real_ else fit$paths[suku, "Y"]
    }, 0)
  }
  ulang <- function(i) {
    set.seed(1000 * i + n)
    data <- if (bertingkat) buat_bertingkat(n, loading, reflektif) else buat_data(n, loading, nama)
    asli <- taksir(data)
    tarikan <- replicate(sampel, taksir(data[sample.int(n, replace = TRUE), ]))
    # Tipe 7 dipakai aplikasi. Dengan 300 tarikan taraf harapannya 5,6%; tipe 6 tepat 5%, seperti tipe 7 dengan ribuan tarikan.
    tolak <- function(tipe) {
      batas <- apply(tarikan, 1, quantile, c(.025, .975), na.rm = TRUE, type = tipe)
      ifelse(is.na(asli), NA, batas[1, ] > 0 | batas[2, ] < 0)
    }
    c(tolak(7), mean(is.na(tarikan[1, ])), tolak(6))
  }
  hasil <- do.call(rbind, parallel::mclapply(mulai + seq_len(ulangan), ulang, mc.cores = inti))
  tabel <- data.frame(istilah = jenis, n, loading, ulangan, sampel, plsc = 100 * mean(hasil[, 1], na.rm = TRUE), pls = 100 * mean(hasil[, 2]),
             tidak_layak = 100 * mean(is.na(hasil[, 1])), dibuang = 100 * mean(hasil[, 3]))
  if (mulai > 0) tabel <- cbind(tabel, plsc_tipe6 = 100 * mean(hasil[, 4], na.rm = TRUE), pls_tipe6 = 100 * mean(hasil[, 5]))
  tabel
}
kondisi <- data.frame(
  istilah = rep(names(istilah), c(4, 2, 2, 1, 1)), n = c(100, 200, 200, 500, 200, 500, 200, 500, 200, 200), loading = c(.8, .7, .8, .8, .8, .8, .8, .8, .8, .8)
)
if (!is.na(pilih(4, NA))) kondisi <- kondisi[pilih(4, NA), ]
hasil <- do.call(rbind, lapply(seq_len(nrow(kondisi)), function(k) satu_kondisi(kondisi$istilah[k], kondisi$n[k], kondisi$loading[k])))
print(hasil, digits = 3)
berkas <- if (mulai > 0) "laporan/data/plsc_simulasi_ulang.csv" else "laporan/data/plsc_simulasi.csv"
if (!is.na(pilih(4, NA)) && file.exists(berkas)) {
  lama <- utils::read.csv(berkas)
  kunci <- function(tabel) paste(tabel$istilah, tabel$n, tabel$loading)
  hasil <- rbind(lama[!kunci(lama) %in% kunci(hasil), ], hasil)
}
utils::write.csv(hasil, berkas, row.names = FALSE)
