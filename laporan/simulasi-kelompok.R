# Galat tipe I uji menyeluruh tiga kelompok dan uji pasangannya (F-27).
# Jalankan dari akar repo: Rscript laporan/simulasi-kelompok.R [ulangan] [permutasi] [inti]
# Terpisah dari hitung.R karena lama; hasilnya dibaca hitung.R.
suppressMessages(pkgload::load_all(".", quiet = TRUE))
argumen <- as.integer(commandArgs(TRUE))
pilih <- function(k, bawaan) if (length(argumen) < k) bawaan else argumen[k]
ulangan <- pilih(1, 1000)
permutasi <- pilih(2, 199)
inti <- pilih(3, max(1, parallel::detectCores() - 2))
model <- pls_model(lapply(c("X", "W", "Y"), function(v) construct(v, paste0(v, 1:3))), list(c("X", "Y"), c("W", "Y")))
# Jalur benar sama di semua kelompok (0,4 dan 0,3). `berekor`: kelompok pertama berdistribusi t dengan 3 derajat bebas.
buat_kelompok <- function(n, berekor) {
  acak <- function() if (berekor) rt(n, 3) / sqrt(3) else rnorm(n)
  x <- acak()
  w <- .3 * x + sqrt(.91) * acak()
  y <- .4 * x + .3 * w + sqrt(1 - .322) * acak()
  isi <- lapply(list(x, w, y), function(v) replicate(3, .8 * v + .6 * rnorm(n)))
  stats::setNames(as.data.frame(do.call(cbind, isi)), unlist(lapply(c("X", "W", "Y"), paste0, 1:3)))
}
kondisi <- list(
  "Ukuran sama" = list(n = c(100, 100, 100), berekor = FALSE),
  "Ukuran timpang" = list(n = c(50, 100, 200), berekor = FALSE),
  "Ukuran timpang, kelompok terkecil berekor panjang" = list(n = c(50, 100, 200), berekor = TRUE)
)
satu <- function(i, k) {
  set.seed(1000 * i + k)
  n <- kondisi[[k]]$n
  data <- do.call(rbind, lapply(1:3, function(g) buat_kelompok(n[g], g == 1 && kondisi[[k]]$berekor)))
  kelompok <- list(name = "g", values = rep(1:3, n), groups = c("1", "2", "3"))
  hasil <- compare_groups(data, model, kelompok, list(bootstrap = permutasi, seed = i))
  pasangan <- lapply(hasil$pairs, function(p) p$paths[1, c("p", "p_holm")])
  c(menyeluruh = hasil$omnibus$p[1] < .05, tanpa = any(vapply(pasangan, function(p) p$p, 0) < .05), holm = any(vapply(pasangan, function(p) p$p_holm, 0) < .05))
}
hasil <- do.call(rbind, lapply(seq_along(kondisi), function(k) {
  tolak <- do.call(rbind, parallel::mclapply(seq_len(ulangan), satu, k = k, mc.cores = inti))
  data.frame(keadaan = names(kondisi)[k], ukuran = paste(kondisi[[k]]$n, collapse = "/"), ulangan, permutasi, t(100 * colMeans(tolak, na.rm = TRUE)), gagal = sum(!complete.cases(tolak)))
}))
print(hasil, digits = 3)
if (ulangan >= 500) utils::write.csv(hasil, "laporan/data/kelompok_simulasi.csv", row.names = FALSE)
