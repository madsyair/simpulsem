# Implementasi PEMBANDING (R dasar) untuk A-25 sampai A-29. Kejelasan didahulukan daripada kecepatan.
# Berkas ini hanya mendefinisikan fungsi. Fungsi yang bermula dari indikator memakai pls() dan alat bantu
# di referensi.R (TOL, ref_dengan_seed, ref_buat_permutasi, gagal): source referensi.R lebih dahulu.
# Nama suku memakai tanda ":", misalnya "X:W" (interaksi), "X:X" (kuadratik), "X:W:Z" (tiga arah).

# ------------------------------------------------------------ alat bantu bersama --

pecah_suku <- function(s) strsplit(s, ":", fixed = TRUE)[[1]]
baku_suku <- function(s) vapply(s, function(u) paste(sort(pecah_suku(u)), collapse = ":"), "", USE.NAMES = FALSE)

# Bootstrap umum: fungsi(Xb) mengembalikan vektor bernama; seluruh rangkaian diulang pada tiap ulangan.
ref_boot_umum <- function(X, fungsi, B = 999, seed = 1, indeks = NULL) {
  n <- nrow(X)
  if (is.null(indeks)) indeks <- ref_dengan_seed(seed, t(vapply(seq_len(B), function(b) sample.int(n, n, TRUE), integer(n))))
  asli <- fungsi(X)
  D <- matrix(NA_real_, nrow(indeks), length(asli), dimnames = list(NULL, names(asli)))
  for (b in seq_len(nrow(indeks))) {
    h <- tryCatch(fungsi(X[indeks[b, ], , drop = FALSE]), error = function(e) NULL)
    if (!is.null(h) && all(is.finite(h))) D[b, ] <- h
  }
  sah <- !is.na(D[, 1])
  list(asli = asli, draws = D[sah, , drop = FALSE], gagal = sum(!sah), indeks = indeks)
}

# Ringkasan: taksiran asli, simpangan baku ulangan, percentile CI (quantile tipe 7).
ref_ringkas_boot <- function(asli, draws, alfa = 0.05) {
  draws <- as.matrix(draws)
  ci <- t(apply(draws, 2, quantile, probs = c(alfa / 2, 1 - alfa / 2), names = FALSE, type = 7))
  data.frame(taksiran = unname(asli), se = unname(apply(draws, 2, sd)), bawah = ci[, 1], atas = ci[, 2], row.names = names(asli))
}

# ------------------------------------------------- A-25 index of moderated mediation --

# ruas = list(c("1" = a1, W = a3), c("1" = b1)): slope tiap ruas sebagai polinomial moderator.
ref_periksa_ruas <- function(ruas) {
  for (r in ruas) if (is.null(names(r)) || !"1" %in% names(r) || anyDuplicated(names(r)) || any(!is.finite(r)))
    stop("setiap ruas harus bernama unik, memuat '1', dan berisi angka terhingga")
  invisible(TRUE)
}

# Koefisien omega sebagai polinomial moderator (hasil kali semua ruas, langkah 2).
ref_polinom_omega <- function(ruas) {
  ref_periksa_ruas(ruas)
  P <- c("1" = 1)
  for (r in ruas) {
    baru <- numeric(0)
    for (p in names(P)) for (s in names(r)) {
      faktor <- setdiff(c(pecah_suku(p), pecah_suku(s)), "1")
      semua <- c(pecah_suku(p), pecah_suku(s)); semua <- sort(semua[semua != "1"])
      kunci <- if (length(faktor)) paste(semua, collapse = ":") else "1"
      baru[kunci] <- (if (kunci %in% names(baru)) baru[[kunci]] else 0) + P[[p]] * r[[s]]
    }
    P <- baru
  }
  P
}

# Nilai polinomial pada moderator tertentu; nilai = c(W = 1, Z = 0)
ref_nilai_polinom <- function(P, nilai) {
  sum(vapply(names(P), function(s) if (s == "1") P[[s]] else {
    m <- pecah_suku(s)
    if (!all(m %in% names(nilai))) stop("nilai moderator belum diberikan: ", toString(setdiff(m, names(nilai))))
    P[[s]] * prod(nilai[m])
  }, 0))
}

# omega(nilai) langsung sebagai hasil kali slope bersyarat (bukan lewat polinomial, supaya saling memeriksa)
ref_omega <- function(ruas, nilai = NULL) {
  ref_periksa_ruas(ruas)
  prod(vapply(ruas, ref_nilai_polinom, 0, nilai = nilai))
}

# Kasus dan parameter yang layak dilaporkan (langkah 3-5)
ref_index_modmed <- function(ruas, titik = c(-1, 0, 1)) {
  ref_periksa_ruas(ruas)
  mods <- lapply(ruas, function(r) unique(unlist(lapply(setdiff(names(r), "1"), pecah_suku))))
  banyak <- sum(lengths(mods) > 0)
  semua <- unique(unlist(mods))
  P <- ref_polinom_omega(ruas)
  ulang <- semua[vapply(semua, function(m) sum(vapply(mods, function(u) m %in% u, TRUE)) > 1, TRUE)]
  kasus <- if (banyak == 0) "tanpa moderasi" else if (banyak == 1 && length(semua) == 1 && setequal(names(P), c("1", semua)))
    "satu ruas, satu moderator" else if (banyak == 1) "satu ruas, beberapa suku moderator" else if (length(ulang))
    "moderator sama pada beberapa ruas" else "moderator berbeda pada ruas berbeda"
  index <- if (banyak == 1) P[setdiff(names(P), "1")] else NULL   # index parsial per suku; NULL = tidak ada satu index
  omega <- selisih <- NULL
  if (length(semua) == 1) {
    omega <- setNames(vapply(titik, function(w) ref_omega(ruas, setNames(w, semua)), 0), titik)
    ps <- combn(length(titik), 2)
    selisih <- setNames(omega[ps[2, ]] - omega[ps[1, ]], paste0("(", titik[ps[2, ]], ")-(", titik[ps[1, ]], ")"))
  }
  list(kasus = kasus, index = index, polinom = P, omega = omega, selisih = selisih)
}

# Laju d omega / d mod pada nilai tertentu (turunan polinomial)
ref_laju_omega <- function(ruas, mod, nilai) {
  P <- ref_polinom_omega(ruas)
  nilai[setdiff(mod, names(nilai))] <- 0
  sum(vapply(names(P), function(s) {
    m <- pecah_suku(s); k <- sum(m == mod)
    if (k == 0) 0 else P[[s]] * k * prod(nilai[m[-match(mod, m)]])
  }, 0))
}

# Instantaneous indirect effect: M = a0 + a1 X + a2 X^2 + a3 XW + a4 W; Y memuat b1 M + b2 M^2
ref_theta_sesaat <- function(x, a1, a2 = 0, b1, b2 = 0, a3 = 0, a4 = 0, w = 0, a0 = 0) {
  M <- a0 + a1 * x + a2 * x^2 + a3 * x * w + a4 * w
  (a1 + 2 * a2 * x + a3 * w) * (b1 + 2 * b2 * M)
}

# ----------------------------------------------------------------------- A-26 BIC --

ref_bic <- function(R2, n, p) {                  # p = banyak prediktor langsung pada persamaan konstruk tujuan
  if (any(R2 < 0 | R2 >= 1)) stop("R2 harus berada pada [0, 1)")
  if (any(n <= p + 1)) stop("n harus lebih besar daripada banyak prediktor + 1")
  n * log((1 - R2) * (n - 1) / n) + (p + 1) * log(n)
}

ref_bic_skor <- function(Y, y, prediktor) {      # dari skor: suku hasil kali dihitung satu prediktor
  Y <- scale(as.matrix(Y)[, unique(c(y, unlist(lapply(prediktor, pecah_suku)))), drop = FALSE])
  P <- vapply(prediktor, function(s) { h <- apply(Y[, pecah_suku(s), drop = FALSE], 1, prod); h - mean(h) }, numeric(nrow(Y)))
  sisa <- qr.resid(qr(P), Y[, y])
  R2 <- 1 - sum(sisa^2) / (nrow(Y) - 1)
  c(R2 = R2, BIC = ref_bic(R2, nrow(Y), length(prediktor)))
}

ref_bobot_bic <- function(bic, n = NULL) {
  if (any(!is.finite(bic))) stop("BIC harus terhingga")
  if (!is.null(n) && length(unique(n)) > 1) stop("n antarmodel berbeda: BIC tidak sebanding")
  delta <- bic - min(bic)
  L <- exp(-delta / 2)
  data.frame(bic = bic, delta = delta, bobot = L / sum(L))
}

ref_impas_f2 <- function(n) n^(1 / n) - 1        # f2 terkecil agar satu prediktor tambahan menurunkan BIC

# ------------------------------------------------ A-27 tiga kelompok atau lebih --

ref_T_kelompok <- function(B, n) {               # B: matriks G x p (baris = kelompok); n: ukuran kelompok
  B <- as.matrix(B)
  tengah <- colSums(B * n) / sum(n)
  colSums(n * sweep(B, 2, tengah)^2)
}

ref_holm <- function(p) {
  m <- length(p); o <- order(p); hasil <- numeric(m); maks <- 0
  for (i in seq_len(m)) { maks <- max(maks, min(1, (m - i + 1) * p[o[i]])); hasil[o[i]] <- maks }
  setNames(hasil, names(p))
}

ref_p_atas <- function(t_obs, t_acak) {          # p satu sisi atas; seri (selisih pembulatan) dihitung
  (1 + sum(t_acak >= t_obs - 1e-10 * max(1, abs(t_obs)))) / (1 + length(t_acak))
}

ref_theta_jalur <- function(model) function(X) { # pengestimasi bawaan: semua jalur pls() sebagai vektor bernama
  f <- pls(X, model)
  if (gagal(f)) stop(f$pesan)
  setNames(f$B[model$paths[, 2:1, drop = FALSE]], paste0(model$paths[, 1], "->", model$paths[, 2]))
}

# X: matriks data mentah; g: kelompok; theta: fungsi(X) -> vektor bernama.
# perm: R x N untuk uji menyeluruh; perm_pasangan: daftar matriks R x (n_g + n_h), nomor baris mengacu pada data tersusun.
ref_banding_kelompok <- function(X, g, theta, R = 999, seed = 1, alfa = 0.05, perm = NULL, perm_pasangan = NULL) {
  if (length(g) != nrow(X) || anyNA(g)) stop("g harus sepanjang baris X dan tanpa NA")
  g <- droplevels(as.factor(g)); lev <- levels(g); G <- length(lev)
  if (G < 2) stop("perlu sedikitnya dua kelompok")
  X <- X[order(as.integer(g)), , drop = FALSE]; n <- as.vector(table(g)); g <- rep(seq_len(G), n)
  taksir <- function(Xs, label) do.call(rbind, lapply(sort(unique(label)), function(h) theta(Xs[label == h, , drop = FALSE])))
  coba <- function(Xs, label) tryCatch({ h <- taksir(Xs, label); if (all(is.finite(h))) h else NULL }, error = function(e) NULL)
  B <- taksir(X, g); rownames(B) <- lev                                   # langkah 2
  T_obs <- ref_T_kelompok(B, n)
  perm <- ref_buat_permutasi(nrow(X), R, seed, perm)                      # langkah 3-4
  acak <- lapply(seq_len(nrow(perm)), function(r) { h <- coba(X[perm[r, ], , drop = FALSE], g); if (is.null(h)) NULL else ref_T_kelompok(h, n) })
  sah <- do.call(rbind, acak)
  if (is.null(sah)) stop("semua permutasi uji menyeluruh gagal")
  p <- vapply(seq_along(T_obs), function(k) ref_p_atas(T_obs[k], sah[, k]), 0)
  menyeluruh <- data.frame(jalur = colnames(B), T = unname(T_obs), p = p, p_holm = ref_holm(p), R_sah = nrow(sah), gagal = nrow(perm) - nrow(sah))
  ps <- combn(G, 2)                                                       # langkah 5: acak hanya di dalam pasangan
  pasangan <- do.call(rbind, lapply(seq_len(ncol(ps)), function(c) {
    a <- ps[1, c]; b <- ps[2, c]; i <- g %in% c(a, b); Xp <- X[i, , drop = FALSE]; gp <- g[i]
    pp <- ref_buat_permutasi(nrow(Xp), R, seed + c, perm_pasangan[[c]])
    D <- do.call(rbind, lapply(seq_len(nrow(pp)), function(r) { h <- coba(Xp[pp[r, ], , drop = FALSE], gp); if (is.null(h)) NULL else h[1, ] - h[2, ] }))
    if (is.null(D)) stop("semua permutasi pasangan gagal: ", lev[a], "-", lev[b])
    d <- B[a, ] - B[b, ]
    data.frame(jalur = colnames(B), kelompok1 = lev[a], kelompok2 = lev[b], selisih = unname(d),
               p = vapply(seq_along(d), function(k) ref_p_atas(abs(d[k]), abs(D[, k])), 0), R_sah = nrow(D), gagal = nrow(pp) - nrow(D))
  }))
  pasangan$p_holm <- ref_holm(pasangan$p)                                 # langkah 6: keluarga = jalur x pasangan
  m <- nrow(pasangan)
  list(koefisien = B, n = setNames(n, lev), menyeluruh = menyeluruh, pasangan = pasangan, m = m,
       R_minimum = ceiling(m / alfa - 1 - 1e-9), R_cukup = min(pasangan$R_sah) >= m / alfa - 1 - 1e-9)
}

# ------------------------------------------------------------ A-28 interaksi tiga arah --

SUKU3 <- c("X", "W", "Z", "X:W", "X:Z", "W:Z", "X:W:Z")

# OLS dengan intersep atas hasil kali skor yang TIDAK dibakukan ulang. kontrol: matriks prediktor lain, opsional.
ref_ols_tiga_arah <- function(y, x, w, z, kontrol = NULL) {
  D <- cbind(x, w, z, x * w, x * z, w * z, x * w * z); colnames(D) <- SUKU3
  if (!is.null(kontrol)) D <- cbind(D, as.matrix(kontrol))
  M <- cbind("(Intersep)" = 1, D)
  if (qr(M)$rank < ncol(M)) stop("matriks penjelas singular")
  XtX <- solve(crossprod(M)); b <- drop(XtX %*% crossprod(M, y))
  sisa <- y - drop(M %*% b); db <- length(y) - ncol(M)
  V <- XtX * sum(sisa^2) / db
  jkt <- sum((y - mean(y))^2); R2 <- 1 - sum(sisa^2) / jkt
  tanpa <- M[, colnames(M) != "X:W:Z", drop = FALSE]
  R2_tanpa <- 1 - sum(qr.resid(qr(tanpa), y)^2) / jkt
  list(b = b, V = V, db = db, R2 = R2, f2 = (R2 - R2_tanpa) / (1 - R2), sd_suku = apply(D, 2, sd))
}

ref_kembalikan_skala <- function(c_baku, sd_suku) c_baku / sd_suku        # b_j = c_j / sd(P_j)

# titik: nilai W dan Z; bawaan +1 dan -1 (moderator 0/1: c(1, 0)). Garis 1..4 = (W1,Z1), (W1,Z2), (W2,Z1), (W2,Z2)
ref_garis3 <- function(titik_w = c(1, -1), titik_z = c(1, -1)) {
  k <- data.frame(w = rep(titik_w, each = 2), z = rep(titik_z, 2))
  cbind("X" = 1, "X:W" = k$w, "X:Z" = k$z, "X:W:Z" = k$w * k$z)
}

PASANGAN3 <- rbind(c(1, 3), c(2, 4), c(1, 2), c(3, 4), c(1, 4), c(2, 3))

# b: vektor bernama (memuat X, X:W, X:Z, X:W:Z); V dan db opsional untuk SE analitis.
ref_slope3 <- function(b, V = NULL, db = NULL, titik_w = c(1, -1), titik_z = c(1, -1)) {
  g <- ref_garis3(titik_w, titik_z); s <- colnames(g)
  d <- g[PASANGAN3[, 1], ] - g[PASANGAN3[, 2], ]
  hitung <- function(K, nama) {
    h <- data.frame(nama = nama, taksiran = drop(K %*% b[s]))
    if (!is.null(V)) {
      h$se <- sqrt(rowSums((K %*% V[s, s]) * K)); h$t <- h$taksiran / h$se
      h$p <- 2 * pt(-abs(h$t), db)
    }
    h
  }
  slope <- hitung(g, paste("garis", 1:4))
  beda <- hitung(d, paste(PASANGAN3[, 1], PASANGAN3[, 2], sep = "-"))
  if (!is.null(V)) beda$p_holm <- ref_holm(beda$p)
  u <- slope$taksiran
  list(slope = slope, beda = beda, beda_dari_beda = (u[1] - u[2]) - (u[3] - u[4]))
}

# Two-stage dari indikator: skor tahap 1 tanpa interaksi, lalu OLS. Prediktor lain dari y menjadi kontrol.
ref_dua_tahap3 <- function(X, model, y, x, w, z) {
  f <- pls(X, model)
  if (gagal(f)) stop(f$pesan)
  pred <- model$paths[model$paths[, 2] == y, 1]
  if (!all(c(x, w, z) %in% pred)) stop("x, w, dan z harus menjadi prediktor langsung y pada tahap 1")
  lain <- setdiff(pred, c(x, w, z))
  ref_ols_tiga_arah(f$Y[, y], f$Y[, x], f$Y[, w], f$Y[, z], if (length(lain)) f$Y[, lain, drop = FALSE])
}

# --------------------------------------- A-29 PLSc nonlinear dan higher-order construct --

# rho_A satu blok; S = korelasi indikator, w = weight dengan w'Sw = 1
ref_rho_a <- function(S, w) {
  ww <- tcrossprod(w)
  sum(w^2)^2 * drop(t(w) %*% (S - diag(diag(S))) %*% w) / drop(t(w) %*% (ww - diag(diag(ww))) %*% w)
}

# Reliabilitas skor tiap blok: Mode A >= 2 indikator -> rho_A; Mode B atau satu indikator -> 1; rel = nilai dari luar.
ref_reliabilitas <- function(f, model, rel = NULL) {
  r <- setNames(numeric(length(model$blocks)), names(model$blocks)); L <- list()
  for (j in names(r)) {
    k <- model$blocks[[j]]; w <- f$W[k, j]
    luar <- j %in% names(rel)
    r[j] <- if (luar) rel[[j]] else if (length(k) == 1 || model$mode[[j]] == "B") 1 else ref_rho_a(cor(f$Z[, k]), w)
    if (!is.finite(r[j]) || r[j] <= 0 || r[j] > 1 + 1e-10) stop("tak layak: reliabilitas ", j, " = ", format(r[j]))
    L[[j]] <- if (!luar && length(k) > 1 && model$mode[[j]] == "A") w * sqrt(r[j]) / sum(w^2) else f$L[k, j]
    names(L[[j]]) <- k
    if (any(abs(L[[j]]) > 1 + 1e-10)) stop("tak layak: loading ", j, " melebihi 1")
  }
  list(rel = r, loading = L)
}

# E(prod eta_i^e_i) dari skor. Polinomial h_e memenuhi E[h_e(y) | eta] = eta^e untuk y = Q eta + delta.
ref_momen_laten <- function(Y, Q, e) {
  h <- rep(1, nrow(Y))
  for (i in names(e)[e > 0]) {
    y <- Y[, i]; q <- Q[[i]]; v <- 1 - q^2       # v = ragam galat skor
    h <- h * switch(as.character(e[[i]]), "1" = y / q, "2" = (y^2 - v) / q^2, "3" = (y^3 - 3 * v * y) / q^3,
                    "4" = (y^4 - 6 * v * y^2 + 3 * v^2) / q^4, stop("pangkat ", e[[i]], " atas ", i, " di luar lingkup"))
  }
  mean(h)
}

# Satu persamaan. Y: skor (dibakukan di sini dengan pembagi n); Q = sqrt(reliabilitas), bernama.
ref_plsc_persamaan <- function(Y, Q, y, suku) {
  Y <- as.matrix(Y); n <- nrow(Y)
  Y <- sweep(Y, 2, colMeans(Y)); Y <- sweep(Y, 2, sqrt(colMeans(Y^2)), "/")
  nama <- colnames(Y); daftar <- lapply(suku, pecah_suku)
  if (!all(unlist(daftar) %in% nama)) stop("konstruk pada suku tidak dikenal")
  if (y %in% unlist(daftar)) stop("konstruk tujuan muncul di ruas kanan")
  pangkat <- function(v) setNames(tabulate(match(v, nama), length(nama)), nama)
  E <- function(v) ref_momen_laten(Y, Q, pangkat(v))
  p <- length(suku); tengah <- vapply(daftar, function(a) if (length(a) == 1) 0 else E(a), 0)
  V <- matrix(0, p, p, dimnames = list(suku, suku))
  for (a in seq_len(p)) for (b in seq_len(a))
    V[a, b] <- V[b, a] <- E(c(daftar[[a]], daftar[[b]])) - tengah[a] * tengah[b]
  cv <- setNames(vapply(daftar, function(a) E(c(y, a)), 0), suku)          # E(eta_y) = 0
  dasar <- unique(c(y, unlist(daftar)))
  K <- outer(dasar, dasar, Vectorize(function(a, b) if (a == b) 1 else E(c(a, b))))
  if (any(abs(K[upper.tri(K)]) >= 1)) stop("tak layak: korelasi laten mencapai 1")
  if (any(diag(V) <= 0)) stop("tak layak: ragam suku tidak positif: ", toString(suku[diag(V) <= 0]))
  if (min(eigen(cov2cor(V), TRUE, TRUE)$values) < 1e-10) stop("tak layak: kovarians penjelas tidak definit positif")
  g <- drop(solve(V, cv)); R2 <- sum(g * cv)
  if (R2 > 1) stop("tak layak: R2 = ", format(R2))
  list(koef = setNames(g, suku), koef_baku = setNames(g * sqrt(diag(V)), suku), ragam_suku = diag(V), V = V, c = cv, R2 = R2, n = n)
}

# Semua suku orde rendah dari tiap hasil kali harus ada pada persamaannya
ref_periksa_hierarki <- function(persamaan) {
  for (y in names(persamaan)) {
    ada <- baku_suku(persamaan[[y]])
    if (anyDuplicated(ada)) stop("suku ganda pada persamaan ", y)
    for (s in persamaan[[y]]) {
      v <- pecah_suku(s)
      for (k in seq_len(length(v) - 1)) {
        perlu <- unique(baku_suku(combn(v, k, paste, collapse = ":")))
        if (!all(perlu %in% ada)) stop("persamaan ", y, " tidak memuat suku orde rendah: ", toString(setdiff(perlu, ada)))
      }
    }
  }
  invisible(TRUE)
}

# Jalur linear dari persamaan (untuk tahap 1)
ref_jalur_linear <- function(persamaan) {
  do.call(rbind, lapply(names(persamaan), function(y) {
    s <- persamaan[[y]]; s <- s[!grepl(":", s, fixed = TRUE)]
    cbind(s, rep(y, length(s)))
  }))
}

# blok: daftar indikator; mode: "A"/"B"; persamaan: list(Y = c("X", "W", "X:W")); rel: reliabilitas dari luar.
ref_plsc_nonlinear <- function(X, blok, mode, persamaan, rel = NULL) {
  ref_periksa_hierarki(persamaan)
  model <- list(blocks = blok, mode = mode, paths = ref_jalur_linear(persamaan))
  X <- ref_matriks(X, model)
  f <- pls(X, model)
  if (gagal(f)) stop(f$pesan)
  r <- ref_reliabilitas(f, model, rel)
  hasil <- lapply(setNames(names(persamaan), names(persamaan)), function(y) ref_plsc_persamaan(f$Y, sqrt(r$rel), y, persamaan[[y]]))
  list(persamaan = hasil, rel = r$rel, loading = r$loading, skor = f$Y, weight = f$W)
}

# rho_S = w' S* w; S* = korelasi SKOR dimensi dengan diagonal diganti reliabilitas dimensi
ref_rho_s <- function(S_skor, w, rel_dimensi) {
  diag(S_skor) <- rel_dimensi
  drop(t(w) %*% S_skor %*% w)
}

# Weight orde kedua konsisten (hanya untuk H formatif dengan Mode B)
ref_weight_konsisten <- function(S_skor, loading, rel_dimensi) {
  Q <- sqrt(rel_dimensi)
  R <- S_skor / tcrossprod(Q); diag(R) <- 1
  if (min(eigen(R, TRUE, TRUE)$values) < 1e-10) stop("tak layak: korelasi konsisten dimensi tidak definit positif")
  v <- drop(solve(R, loading / Q))
  v / sqrt(drop(t(v) %*% R %*% v))
}

# blok dan mode: konstruk orde pertama saja. hoc = list(H = list(dimensi = c("D1", "D2"), jenis = "formatif" | "reflektif")).
# persamaan boleh memuat H dan suku hasil kali yang melibatkan H.
ref_plsc_hoc <- function(X, blok, mode, hoc, persamaan, rel = NULL) {
  ref_periksa_hierarki(persamaan)
  dimensi <- unlist(lapply(hoc, `[[`, "dimensi"), use.names = FALSE)
  if (anyDuplicated(dimensi) || !all(dimensi %in% names(blok))) stop("dimensi harus dikenal dan hanya dimiliki satu konstruk orde kedua")
  if (any(lengths(lapply(hoc, `[[`, "dimensi")) < 2)) stop("konstruk orde kedua perlu sedikitnya dua dimensi")
  P <- ref_jalur_linear(persamaan)
  if (any(P %in% dimensi)) stop("dimensi tidak boleh muncul langsung pada persamaan")
  ganti <- function(v) if (v %in% names(hoc)) hoc[[v]]$dimensi else v      # tahap 1: H diganti dimensinya (disjoint)
  P1 <- do.call(rbind, lapply(seq_len(nrow(P)), function(i) as.matrix(expand.grid(ganti(P[i, 1]), ganti(P[i, 2]), stringsAsFactors = FALSE))))
  m1 <- list(blocks = blok, mode = mode, paths = unname(P1))
  f1 <- pls(ref_matriks(X, m1), m1)
  if (gagal(f1)) stop("tahap 1: ", f1$pesan)
  r1 <- ref_reliabilitas(f1, m1, rel)
  biasa <- setdiff(names(blok), dimensi)                                   # tahap 2: skor tahap 1 menjadi indikator
  blok2 <- c(setNames(as.list(biasa), biasa), lapply(hoc, `[[`, "dimensi"))
  mode2 <- c(setNames(rep("A", length(biasa)), biasa), vapply(hoc, function(h) if (h$jenis == "formatif") "B" else "A", ""))
  m2 <- list(blocks = blok2, mode = mode2, paths = P)
  f2 <- pls(f1$Y, m2)
  if (gagal(f2)) stop("tahap 2: ", f2$pesan)
  r2 <- r1$rel[biasa]; orde2 <- list()
  for (H in names(hoc)) {                                                  # tahap 3: reliabilitas skor H
    d <- hoc[[H]]$dimensi; S <- cor(f1$Y[, d]); w <- f2$W[d, H]; rd <- r1$rel[d]
    if (hoc[[H]]$jenis == "formatif") {
      r2[H] <- ref_rho_s(S, w, rd)
      orde2[[H]] <- list(weight = ref_weight_konsisten(S, f2$L[d, H], rd), weight_mentah = w, rel = r2[[H]])
    } else {
      r2[H] <- ref_rho_a(S, w)
      orde2[[H]] <- list(loading = w * sqrt(r2[[H]]) / sum(w^2) / sqrt(rd), weight_mentah = w, rel = r2[[H]])
      if (any(abs(orde2[[H]]$loading) > 1 + 1e-10)) stop("tak layak: loading orde kedua ", H, " melebihi 1")
    }
    if (!is.finite(r2[H]) || r2[H] <= 0 || r2[H] > 1 + 1e-10) stop("tak layak: reliabilitas ", H, " = ", format(r2[H]))
  }
  hasil <- lapply(setNames(names(persamaan), names(persamaan)), function(y) ref_plsc_persamaan(f2$Y, sqrt(r2), y, persamaan[[y]]))
  list(persamaan = hasil, orde2 = orde2, rel_tahap1 = r1$rel, rel = r2, loading = r1$loading, skor = f2$Y, skor_tahap1 = f1$Y)
}
