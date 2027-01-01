# Uji mandiri referensi.R. Jalankan: Rscript tests/reference/uji_referensi.R (dari akar repo)
# Argumen opsional: jalur berkas implementasi (dipakai uji mutasi) dan "cepat".
arg <- commandArgs(TRUE)
berkas <- if (length(arg)) arg[1] else "tests/reference/referensi.R"
cepat <- "cepat" %in% arg
source(berkas)

lulus <- 0; jatuh <- 0
cek <- function(nama, syarat) {
  ok <- tryCatch(isTRUE(all(syarat)), error = function(e) { cat("   galat:", conditionMessage(e), "\n"); FALSE })
  if (ok) lulus <<- lulus + 1 else jatuh <<- jatuh + 1
  cat(if (ok) "LULUS " else "GAGAL ", nama, "\n")
}
dekat <- function(a, b, tol = 1e-9) length(a) == length(b) && max(abs(unname(a) - unname(b))) <= tol
galat <- function(kode, pola) {
  p <- tryCatch({ force(kode); "" }, error = function(e) conditionMessage(e))
  grepl(pola, p)
}

# ---- data: 40/30, A (a1-a3, a3 skala 1-7), M satu indikator, Y dua indikator
set.seed(101)
buat <- function(n, bAM, bAY, bMY, kons = 0) {
  A <- rnorm(n); M <- bAM * A + rnorm(n, 0, .8); Y <- bAY * A + bMY * M + rnorm(n, 0, .7)
  s <- function(z, lo, hi) pmin(hi, pmax(lo, round((lo + hi) / 2 + z * (hi - lo) / 5)))
  data.frame(a1 = s(A + rnorm(n, 0, .6), 1, 5), a2 = s(.8 * A + rnorm(n, 0, .6), 1, 5),
             a3 = s(.9 * A + rnorm(n, 0, .5), 1, 7), m1 = s(M, 1, 5),
             y1 = s(Y + rnorm(n, 0, .5), 1, 5), y2 = s(.7 * Y + rnorm(n, 0, .6) + kons, 1, 5))
}
D <- rbind(buat(40, .2, .5, .4), buat(30, .7, .4, .3, .5))
g <- rep(c("k1", "k2"), c(40, 30))
D$a1[5] <- NA; D$m1[55] <- NA
mdl <- list(blocks = list(A = c("a1", "a2", "a3"), M = "m1", Y = c("y1", "y2")),
            mode = c(A = "A", M = "A", Y = "A"),
            paths = rbind(c("A", "M"), c("A", "Y"), c("M", "Y")))
mdlB <- mdl; mdlB$mode[["A"]] <- "B"
batas <- cbind(rep(1, 6), c(5, 5, 7, 5, 5, 5)); rownames(batas) <- names(D)
X <- as.matrix(D); satu <- 1:40; R <- 99

cat("\n== Kontrak pls ==\n")
for (m in list(mdl, mdlB)) {
  lab <- paste("Mode", m$mode[["A"]]); f <- pls(X, m)
  cek(paste(lab, "var skor = 1 dan w'Rw = 1"), dekat(apply(f$Y, 2, var), rep(1, 3)) &&
        dekat(diag(t(f$W) %*% cor(f$Z) %*% f$W), rep(1, 3)))
  cek(paste(lab, "jumlah loading > 0, W nol di luar blok"),
      all(colSums(f$L) > 0) && all(f$W[c("m1", "y1", "y2"), "A"] == 0))
  cek(paste(lab, "B sama dengan lm antarskor, arah B[j,i] = i->j"),
      dekat(f$B["Y", c("A", "M")], coef(lm(Y ~ A + M, as.data.frame(f$Y)))[-1]) &&
        dekat(f$B["M", "A"], cor(f$Y)[1, 2]) && f$B["A", "M"] == 0)
  cek(paste(lab, "T = langsung + tak langsung"),
      dekat(f$T["Y", "A"], f$B["Y", "A"] + f$B["M", "A"] * f$B["Y", "M"]))
  # titik tetap, ditulis ulang langsung dari definisi
  y <- f$Y; e <- cor(y); pr <- drop(y[, "M"] * e["A", "M"] + y[, "Y"] * e["A", "Y"])
  wA <- if (m$mode[["A"]] == "A") cov(f$Z[, 1:3], pr) else coef(lm(pr ~ f$Z[, 1:3]))[-1]
  cek(paste(lab, "titik tetap persamaan path weighting"),
      dekat(drop(wA) / sd(drop(f$Z[, 1:3] %*% wA)), f$W[1:3, "A"]))
}
Xi <- ref_imputasi(X); f <- pls(X, mdl)
# blok Y punya dua pendahulu: inner weight harus koefisien regresi, bukan korelasi
pr <- drop(f$Y[, c("A", "M")] %*% coef(lm(Y ~ A + M, as.data.frame(f$Y)))[-1]); wY <- cov(f$Z[, 5:6], pr)
cek("titik tetap blok Y (pendahulu = regresi)", dekat(drop(wY) / sd(drop(f$Z[, 5:6] %*% wY)), f$W[5:6, "Y"]))
neg0 <- setNames(c(-1, -1, -1, 1, -1, -1), colnames(X))
fn <- pls(X, mdl, w_awal = neg0)
cek("orientasi: mulai dari weight negatif tetap ke arah yang sama", dekat(fn$W, f$W) && dekat(fn$L, f$L) && dekat(fn$Y, f$Y) && dekat(fn$B, f$B))
cek("NA = mean replacement sampel sendiri", dekat(pls(Xi, mdl)$W, f$W))
X2 <- X; X2[, "a3"] <- X2[, "a3"] * 1000 - 7
cek("satuan indikator tidak berpengaruh", dekat(pls(X2, mdl)$W, f$W))
Xk <- X; Xk[, "a2"] <- 3; cek("indikator konstan -> pls_gagal", gagal(pls(Xk, mdl)))
Xk[, "a2"] <- NA; cek("kolom seluruhnya NA -> pls_gagal", gagal(pls(Xk, mdl)))
Xk <- Xi; Xk[, "a2"] <- 2 * Xk[, "a1"] + 1
cek("Mode B singular -> pls_gagal, Mode A tetap jalan", gagal(pls(Xk, mdlB)) && !gagal(pls(Xk, mdl)))
cek("tidak konvergen -> pls_gagal", gagal(pls(X, mdl, maks_iter = 1)))
set.seed(5); s0 <- .Random.seed; invisible(pls(X, mdl)); invisible(ref_micom(D, mdl, g, 39, 1))
cek("RNG pemanggil tidak berubah", identical(s0, .Random.seed))
dua <- list(blocks = list(A = "a1", Y = "y1"), mode = c(A = "A", Y = "A"), paths = cbind("A", "Y"))
cek("dua konstruk satu indikator: b = Pearson", dekat(pls(Xi, dua)$B["Y", "A"], cor(Xi[, "a1"], Xi[, "y1"])))
sik <- mdl; sik$paths <- rbind(sik$paths, c("Y", "A")); cek("siklus ditolak", galat(ref_micom(D, sik, g, 39), "rekursif"))
hoc <- mdl; hoc$blocks$M <- c("m1", "a1"); cek("indikator berulang ditolak", galat(ref_micom(D, hoc, g, 39), "higher-order"))

cat("\n== A-11 MICOM ==\n")
S <- matrix(c(1, .5, .5, 1), 2)
cek("contoh tangan c = 0,951613", dekat(ref_c(c(.7, .4), c(.4, .7), S), .885 / .93, 1e-12))
cek("contoh tangan p = 0,20", dekat(ref_p_c(.5, c(.1, .2, .5, seq(.6, .99, length.out = 16))), .2))
mi <- ref_micom(D, mdl, g, R, seed = 7, L1 = TRUE)
Y0 <- mi$estimasi$f0$Y; N <- 70
cek("diag(S) = 1; |c| <= 1", dekat(diag(mi$estimasi$S), rep(1, 6)) && all(abs(mi$c) <= 1 + 1e-12))
cek("identitas langkah 5 = N-1", dekat(39 * apply(Y0[satu, ], 2, var) + 29 * apply(Y0[-satu, ], 2, var) +
      40 * 30 / N * mi$d_mean^2, rep(N - 1, 3)))
cek("n1 mean1 + n2 mean2 = 0", dekat(40 * colMeans(Y0[satu, ]) + 30 * colMeans(Y0[-satu, ]), rep(0, 3)))
cek("satu indikator: c = 1, p_c = 1", dekat(mi$c[["M"]], 1) && mi$p_c[["M"]] == 1)
cek("p_c <= alfa <=> c + TOL < kritis", all(sapply(c(.05, .1, .2, .5), function(al) {
  z <- ref_micom(D, mdl, g, alfa = al, perm = ref_buat_permutasi(N, 39, 3))
  all((z$p_c <= al + 1e-12) == (z$c + TOL < z$kritis_c)) })))
di_dalam <- function(d, ci) d >= ci[, 1] - TOL & d <= ci[, 2] + TOL
cek("L3: d di dalam CI <=> p > alfa", all(sapply(c(.05, .2, .5, .8), function(al) {
  z <- ref_micom(D, mdl, g, alfa = al, perm = ref_buat_permutasi(N, 39, 3))
  all(di_dalam(z$d_mean, z$ci_mean) == z$lolos_L3a) && all(di_dalam(z$d_var, z$ci_var) == z$lolos_L3b) })))
P <- ref_buat_permutasi(N, R, 7)
cek("permutasi: 1..N sekali per baris", all(apply(P, 1, sort) == 1:N))
tukar <- c(41:70, 1:40); letak <- order(tukar)             # kelompok ditukar, permutasi sepadan
Pt <- matrix(letak[P[, tukar]], nrow = R)
gt <- factor(g, levels = c("k2", "k1")); mt <- ref_micom(D, mdl, gt, perm = Pt)
cek("kelompok ditukar: c dan semua p sama", dekat(mt$c, mi$c) && identical(mt$p_c, mi$p_c) &&
      identical(mt$p_mean, mi$p_mean) && identical(mt$p_var, mi$p_var) && dekat(mt$d_mean, -mi$d_mean))
D2 <- D; D2$a3 <- D2$a3 * 1000 - 7; m2 <- ref_micom(D2, mdl, g, R, 7)
cek("satuan a3 diganti: c dan semua p sama", dekat(m2$c, mi$c) && identical(m2$p_c, mi$p_c) && identical(m2$p_var, mi$p_var))
kembar <- rbind(D[1:40, ], D[1:40, ]); gk <- rep(1:2, each = 40); mk <- ref_micom(kembar, mdl, gk, 39, 1)
cek("kelompok identik: c = 1, p_c = 1, d = 0", dekat(mk$c, rep(1, 3)) && all(mk$p_c == 1) && dekat(mk$d_mean, rep(0, 3)))
cek("urutan baris data masukan tak berpengaruh pada c", {
  a <- c(rbind(1:30, 41:70), 31:40); dekat(ref_micom(D[a, ], mdl, g[a], 39)$c, mi$c) })
cek("status: L1 tidak -> tidak; selain itu ikut L2 dan L3", all(ref_micom(D, mdl, g, 39, L1 = FALSE)$status == "tidak") &&
      all(mi$status == ifelse(!mi$lolos_L2, "tidak", ifelse(mi$lolos_L3a & mi$lolos_L3b, "full", "partial"))))
DB <- D; DB[satu, "y2"] <- 2; cek("indikator konstan di satu kelompok: berhenti + nama",
                                galat(ref_micom(DB, mdl, g, 39), "k1.*y2"))
DL <- D; DL$y2 <- 3; DL$y2[c(1, 41)] <- c(5, 1); ml <- ref_micom(DL, mdl, g, R, 2)
cek("run gagal dihitung: R_sah + F = R, p_maks >= p", ml$F > 0 && ml$R_sah + ml$F == R && all(ml$p_maks >= ml$p_c) &&
      any(grepl("run gagal", ml$peringatan)))
set.seed(4); DN <- data.frame(x1 = rnorm(80)); DN$x2 <- -DN$x1 + rnorm(80, 0, .3); gn2 <- rep(1:2, each = 40)
DN$z <- ifelse(gn2 == 1, DN$x1, DN$x2) + rnorm(80, 0, .2)
neg <- ref_micom(DN, list(blocks = list(A = c("x1", "x2"), Y = "z"), mode = c(A = "A", Y = "A"), paths = cbind("A", "Y")), gn2, 39)
cek("c negatif tidak dimutlakkan dan diperingatkan", neg$c[["A"]] < 0 && any(grepl("berlawanan", neg$peringatan)))
cek("R < 39 ditolak", galat(ref_micom(D, mdl, g, 19), "39"))

cat("\n== A-12 permutation test ==\n")
ds <- c(-.5, -.3, -.2, -.1, .1, .1, .2, .25, .4)
cek("contoh tangan p = 0,40 dan 0,20", ref_hitung_ekstrem(.3, ds, "dua sisi") == 3 && ref_hitung_ekstrem(.3, ds, "b1>b2") == 1)
pa <- c("jalur", "total", "weight", "loading")
pt <- ref_permutation(D, mdl, g, R, 7, parameter = pa)
f1 <- pls(X[satu, ], mdl); f2 <- pls(X[-satu, ], mdl)
cek("d = b1 - b2 dari dua estimasi terpisah", dekat(pt$d[c("A->M", "A->Y", "M->Y")],
      c(f1$B["M", "A"] - f2$B["M", "A"], f1$B["Y", "A"] - f2$B["Y", "A"], f1$B["Y", "M"] - f2$B["Y", "M"])) &&
      dekat(pt$d[["total:A->Y"]], f1$T["Y", "A"] - f2$T["Y", "A"]) &&
      dekat(pt$d[["weight:Y:y2"]], f1$W["y2", "Y"] - f2$W["y2", "Y"]))
cek("batas p dan p(R+1) bulat", all(pt$p >= 1 / 100 & pt$p <= 1 & pt$p <= pt$p_maks) && dekat(pt$p * 100, round(pt$p * 100)))
cek("p <= alfa <=> |d| - TOL > h", all(sapply(c(.05, .1, .3, .6), function(al) {
  z <- ref_permutation(D, mdl, g, alfa = al, parameter = pa, perm = P[1:59, ])
  all((z$p <= al + 1e-12) == (abs(z$d) - TOL > z$daerah_terima[, "atas"])) })))
ptt <- ref_permutation(D, mdl, gt, parameter = pa, perm = Pt)
cek("kelompok ditukar: d berganti tanda, p sama", dekat(ptt$d, -pt$d) && identical(ptt$p, pt$p))
pt2 <- ref_permutation(D2, mdl, g, R, 7, parameter = pa)
cek("satuan a3 diganti: d dan p sama", dekat(pt2$d, pt$d) && identical(pt2$p, pt$p))
pk <- ref_permutation(kembar, mdl, gk, 39, 1); cek("kelompok identik: d = 0, p = 1", dekat(pk$d, rep(0, 3)) && all(pk$p == 1))
p1 <- ref_permutation(D, mdl, g, arah = "b1>b2", perm = P)$p; p2 <- ref_permutation(D, mdl, g, arah = "b1<b2", perm = P)$p
cek("satu sisi: jumlah kedua p >= 1 + 1/(R+1)", all(p1 + p2 >= 1 + 1 / (R + 1) - 1e-12))
pl <- ref_permutation(DL, mdl, g, R, 2)
cek("run gagal sama dengan A-11 (permutasi sama)", pl$F == ml$F && pl$R_sah + pl$F == R && all(pl$p <= pl$p_maks))
cek("susunan label terbatas diperingatkan", any(grepl("terbatas",
      ref_permutation(data.frame(a1 = rnorm(10), y1 = rnorm(10)), dua, rep(1:2, 5), 299)$peringatan)))

cat("\n== A-13 bootstrap MGA (seri setengah) ==\n")
d1 <- c(.5, .6, .7); d2 <- c(.3, .4, .65); mg <- ref_mga(d1, d2)$tabel; mr <- ref_mga(d2, d1)$tabel
cek("contoh tangan, versi 2009: 0,3333; 0,8889; seri 0,2222", dekat(c(mg$P_12_2009, mg$P_21_2009, mg$seri), c(3, 8, 2) / 9))
cek("contoh tangan, seri setengah: 0,2222; 0,7778; p2 0,4444", dekat(c(mg$P_12, mg$P_21, mg$p2), c(2, 7, 4) / 9))
cek("ditukar: P bertukar, p2 sama", dekat(c(mr$P_12, mr$P_21, mr$p2), c(mg$P_21, mg$P_12, mg$p2)))
J <- 200; b1 <- ref_bootstrap(D[satu, ], mdl, J, 3, 1); b2 <- ref_bootstrap(D[-satu, ], mdl, J, 3, 2)
ga <- ref_mga(b1$draws, b2$draws); tb <- ga$tabel
cek("P_12 + P_21 = 1; 2009: 1 + seri; 0 <= p2 <= 1", dekat(tb$P_12 + tb$P_21, rep(1, 3)) &&
      dekat(tb$P_12_2009 + tb$P_21_2009, 1 + tb$seri) && all(tb$p2 >= 0 & tb$p2 <= 1))
langsung <- sapply(1:3, function(m) { o <- outer(2 * mean(b1$draws[, m]) - b1$draws[, m], 2 * mean(b2$draws[, m]) - b2$draws[, m], "-")
  mean(ifelse(abs(o) <= 1e-10, .5, o < 0)) })
cek("sama dengan hitungan pasangan langsung", dekat(tb$P_12, langsung, 1e-12))
cek("geser b*_1 naik: P_12 turun", all(ref_mga(b1$draws + .1, b2$draws)$tabel$P_12 < tb$P_12))
cek("sebaran sama: P_12 = 0,5, p2 = 1", dekat(unlist(ref_mga(b1$draws, b1$draws)$tabel[, c("P_12", "p2")]), rep(c(.5, 1), each = 3), 1e-9))
cek("indeks n_g, substream berbeda, J_sah + F = J", ncol(b1$indeks) == 40 && ncol(b2$indeks) == 30 &&
      !identical(b1$indeks[, 1:5], b2$indeks[, 1:5]) && ga$J1_sah + b1$F == J)
cek("bootstrap indeks identitas = estimasi asli; balik = 0", dekat(
      ref_bootstrap(D[satu, ], mdl, indeks = rbind(1:40, 40:1))$draws[2, ], b1$theta) && all(b1$balik == 0))
DJ <- D[41:70, ]; DJ$y2 <- 3; DJ$y2[1:2] <- 5
bj <- ref_bootstrap(DJ, mdl, 400, 3); cek("hampir konstan: laju gagal dekat (28/30)^30 = 12,6%", abs(bj$F / 400 - .126) < .05)
cek("J sah tak sama: memakai J1*J2 pasangan", { z <- ref_mga(bj$draws, b2$draws)
  z$J1_sah == 400 - bj$F && z$J2_sah == J && dekat(z$tabel$P_12 * z$J1_sah * J * 2, round(z$tabel$P_12 * z$J1_sah * J * 2), 1e-6) })
cek("P = 0 ditampilkan sebagai batas", grepl("^<", ref_mga(b1$draws + 9, b2$draws)$tampil$P_12))
cek("ragam nol ditandai", !ref_mga(rep(1, 5), rep(1, 5))$tabel$dapat_diuji)

cat("\n== A-14 IPMA ==\n")
xs <- cbind(c(0, 25, 75, 100), c(50, 50, 75, 100)); gg <- ref_weight_tak_baku(c(.6, .5), xs)
cek("contoh 1: g dan performance", dekat(gg, c(.386234, .613766), 1e-6) && dekat(sum(gg * colMeans(xs)), 61.50811, 1e-5))
xn <- cbind(c(0, 25, 75, 100), c(25, 50, 50, 75)); gn <- ref_weight_tak_baku(c(.9, -.3), xn)
cek("contoh 2: weight negatif", dekat(gn, c(3.927, -2.927), 1e-3) && dekat(drop(xn %*% gn), c(-73.2, -48.2, 148.2, 173.2), .05) &&
      dekat(sum(gn * colMeans(xn)), 50))
cek("s_j <= 0 dihentikan", galat(ref_weight_tak_baku(c(.1, -.9), xn), "dinormalkan"))
ip <- ref_ipma(D, mdl, batas); r <- ip$rinci
cek("0 <= x' <= 100, cor(x') = cor(imputasi)", all(r$Xs >= 0 & r$Xs <= 100) && dekat(cor(r$Xs), cor(Xi)))
cek("jumlah g = 1; cor(Y, skor PLS) = 1 (blok skala campuran)", dekat(colSums(r$G), rep(1, 3)) && dekat(diag(cor(r$Y, r$pls$Y)), rep(1, 3)))
cek("Bu = OLS dengan intersep", dekat(r$Bu["Y", c("A", "M")], coef(lm(Y ~ A + M, as.data.frame(r$Y)))[-1]) &&
      dekat(ip$intersep, coef(lm(Y ~ A + M, as.data.frame(r$Y)))[1], 1e-7))
dg <- apply(r$Y, 2, sd); cek("Tu = D T D^-1, diagonal nol", dekat(r$Tu, diag(dg) %*% r$pls$T %*% diag(1 / dg)) && all(abs(diag(r$Tu)) < 1e-12))
cek("jumlah importance indikator = importance konstruk", dekat(tapply(ip$indikator$importance, ip$indikator$konstruk, sum)[c("A", "M")], ip$konstruk$importance))
cek("performance di antara mean indikator blok", with(ip, konstruk["A", "performance"] >= min(indikator$performance[1:3]) &&
      konstruk["A", "performance"] <= max(indikator$performance[1:3])))
cek("performance indikator = mean teramati diskalakan", dekat(ip$indikator["a1", "performance"], 100 * (mean(D$a1, na.rm = TRUE) - 1) / 4))
cek("tafsir satu poin: Y naik sebesar importance", { # naikkan skor A satu poin, rambatkan lewat model
  dM <- r$Bu["M", "A"]; dekat(r$Bu["Y", "A"] + r$Bu["Y", "M"] * dM, ip$konstruk["A", "importance"]) })
cek("target M: H = {A}, tanpa kuadran, Tu = Bu", { z <- ref_ipma(D, mdl, batas, "M")
  identical(z$konstruk$nama, "A") && is.na(z$konstruk$kuadran) && dekat(z$konstruk$importance, z$konstruk$langsung) })
DX <- D; DX$a2[9] <- 6; cek("nilai di luar batas ditolak dengan lokasi", galat(ref_ipma(DX, mdl, batas), "baris 9 kolom a2"))
cek("batas amatan hanya eksplisit dan diperingatkan", galat(ref_ipma(D, mdl), "limits") && length(ref_ipma(D, mdl, "amatan")$peringatan) >= 1)
cek("satuan a3 (batas ikut diganti): hasil sama", { b <- batas; b["a3", ] <- b["a3", ] * 1000 - 7
  dekat(unlist(ref_ipma(D2, mdl, b)$konstruk[, 2:5]), unlist(ip$konstruk[, 2:5]), 1e-8) })
cek("eksogen sebagai target ditolak", galat(ref_ipma(D, mdl, batas, "A"), "endogen"))
cek("kuadran: prioritas dan pada garis", identical(ref_kuadran(c(.5, .1, .3), c(20, 60, 40), c(x = .3, y = 40)),
      c("prioritas", "importance rendah, performance tinggi", "pada garis")))

if (!cepat) {
cat("\n== Sokratik ==\n")
cat("S1. Apakah pls() sungguh path weighting scheme, atau hanya konsisten dengan dirinya sendiri?\n")
if (requireNamespace("seminr", quietly = TRUE)) {
  suppressPackageStartupMessages(library(seminr))
  for (md in c("A", "B")) {
    mm <- constructs(composite("A", c("a1", "a2", "a3"), weights = if (md == "A") mode_A else mode_B),
                     composite("M", "m1"), composite("Y", c("y1", "y2")))
    sm <- relationships(paths("A", c("M", "Y")), paths("M", "Y"))
    capture.output(suppressMessages(e <- estimate_pls(as.data.frame(Xi), mm, sm, inner_weights = path_weighting,
                                                      stopCriterion = 12, maxIt = 3000)))
    h <- pls(Xi, if (md == "A") mdl else mdlB)
    bw <- max(abs(e$outer_weights[rownames(h$W), colnames(h$W)] - h$W)); bb <- max(abs(t(e$path_coef[colnames(h$B), colnames(h$B)]) - h$B))
    cat(sprintf("   seminr Mode %s: beda maks weight %.1e, jalur %.1e\n", md, bw, bb))
    cek(paste("cocok dengan seminr, Mode", md), bw < 1e-8 && bb < 1e-8)
  }
}
if (requireNamespace("cSEM", quietly = TRUE)) {
  lav <- "M ~ A\nY ~ A + M\nA <~ a1 + a2 + a3\nM <~ m1\nY <~ y1 + y2"
  DG <- as.data.frame(Xi); m11 <- pls(Xi[satu, ], mdl); m22 <- pls(Xi[-satu, ], mdl)
  e <- try(lapply(list(Xi, Xi[satu, ], Xi[-satu, ]), function(z) cSEM::csem(as.data.frame(z), lav, .disattenuate = FALSE,
        .PLS_modes = "modeA", .PLS_weight_scheme_inner = "path", .tolerance = 1e-12, .iter_max = 3000)), silent = TRUE)
  if (inherits(e, "try-error")) cat("   cSEM tidak dapat dijalankan:", conditionMessage(attr(e, "condition")), "\n") else {
    bd <- mapply(function(a, b) max(abs(t(a$Estimates$Weight_estimates)[rownames(b$W), colnames(b$W)] - b$W)), e, list(pls(Xi, mdl), m11, m22))
    cat("   cSEM: beda maks weight", format(bd, digits = 2), "\n"); cek("cocok dengan cSEM", all(bd < 1e-8))
  }
}
cat("S2. Apakah uji permutasi menolak sekitar alfa bila H0 benar? (400 ulangan, R = 39, alfa = 0,05)\n")
set.seed(2027); kecil <- list(blocks = list(A = c("x1", "x2"), Y = c("z1", "z2")), mode = c(A = "A", Y = "A"), paths = cbind("A", "Y"))
tolak <- t(replicate(400, {
  n <- 60; a <- rnorm(n); y <- .5 * a + rnorm(n, 0, .8)
  d <- data.frame(x1 = a + rnorm(n, 0, .5), x2 = a + rnorm(n, 0, .7), z1 = y + rnorm(n, 0, .5), z2 = y + rnorm(n, 0, .7))
  gr <- rep(1:2, c(40, 20)); PP <- ref_buat_permutasi(n, 39, sample.int(1e6, 1))
  m <- ref_micom(d, kecil, gr, perm = PP); p <- ref_permutation(d, kecil, gr, perm = PP)
  c(L2 = m$p_c[["A"]], L3a = m$p_mean[["A"]], L3b = m$p_var[["A"]], jalur = p$p[[1]]) <= .05 + 1e-12 }))
print(round(colMeans(tolak), 3)); cek("taraf nyata dalam 0,05 +- 4 galat baku", all(abs(colMeans(tolak) - .05) < 4 * sqrt(.05 * .95 / 400)))
cat("S3. Apakah hasil bergantung pada weight awal atau urutan baris melebihi TOL?\n")
set.seed(8); beda <- c(awal = 0, baris = 0)
for (i in 1:200) {
  md <- if (i %% 2) mdl else mdlB; x <- X[sample(70, 35), ]; a <- pls(x, md); if (gagal(a)) next
  b <- pls(x, md, w_awal = setNames(runif(6, .05, 1), colnames(X))); k <- pls(x[sample(35), ], md)
  if (gagal(b) || gagal(k)) { beda[] <- Inf; break }
  beda <- pmax(beda, c(max(abs(a$W - b$W)), max(abs(a$W - k$W)))) }
print(beda); cek("beda weight < TOL", all(beda < TOL))
}
cat(sprintf("\nLULUS %d, GAGAL %d\n", lulus, jatuh)); if (jatuh) quit(status = 1)
