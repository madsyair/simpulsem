# Implementasi PEMBANDING (R dasar) untuk A-11 MICOM, A-12 permutation test,
# A-13 bootstrap MGA, dan A-14 IPMA. Mengutamakan keterbacaan, bukan kecepatan.
#
# model = list(blocks = list(A = c("a1","a2"), ...),
#              mode   = c(A = "A", ...),            # "A" atau "B"
#              paths  = cbind(dari, ke))            # matriks karakter dua kolom

TOL <- 1e-10                       # toleransi seri untuk semua p value

# ---------------------------------------------------------------- alat bantu --

# Matriks A (q x q): A[j, i] = 1 bila ada jalur i -> j
ref_struktur <- function(model) {
  nama <- names(model$blocks)
  A <- matrix(0, length(nama), length(nama), dimnames = list(nama, nama))
  for (r in seq_len(nrow(model$paths))) A[model$paths[r, 2], model$paths[r, 1]] <- 1
  A
}

ref_periksa_model <- function(model, kolom) {
  nama <- names(model$blocks)
  ind <- unlist(model$blocks, use.names = FALSE)
  if (is.null(nama) || anyDuplicated(nama)) stop("nama konstruk harus ada dan unik")
  if (anyDuplicated(ind)) stop("indikator dipakai lebih dari satu blok: higher-order/interaksi ditolak")
  if (!all(ind %in% kolom)) stop("indikator tidak ada di data: ", toString(setdiff(ind, kolom)))
  if (!all(nama %in% names(model$mode)) || !all(model$mode[nama] %in% c("A", "B")))
    stop("mode setiap konstruk harus 'A' atau 'B'")
  if (!all(model$paths %in% nama)) stop("jalur menyebut konstruk yang tidak dikenal")
  if (any(!nama %in% model$paths)) stop("setiap konstruk harus terhubung dengan sedikitnya satu jalur")
  A <- ref_struktur(model)
  pangkat <- A                     # rekursif <=> A^q = 0
  for (s in seq_along(nama)) pangkat <- pangkat %*% A
  if (any(pangkat != 0)) stop("model harus rekursif (tanpa siklus)")
  invisible(TRUE)
}

ref_matriks <- function(data, model) {
  ref_periksa_model(model, colnames(data))
  X <- as.matrix(as.data.frame(data)[, unlist(model$blocks, use.names = FALSE), drop = FALSE])
  if (!is.numeric(X)) stop("indikator harus numerik")
  if (any(is.infinite(X))) stop("data memuat nilai tak hingga")
  rownames(X) <- NULL
  X
}

ref_imputasi <- function(X) {
  for (k in seq_len(ncol(X))) X[is.na(X[, k]), k] <- mean(X[, k], na.rm = TRUE)
  X
}

# Jalankan kode dengan seed tertentu, lalu pulihkan keadaan RNG pemanggil
ref_dengan_seed <- function(seed, kode) {
  ada <- exists(".Random.seed", envir = globalenv(), inherits = FALSE)
  if (ada) lama <- get(".Random.seed", envir = globalenv())
  on.exit(if (ada) assign(".Random.seed", lama, envir = globalenv())
          else rm(".Random.seed", envir = globalenv()))
  set.seed(seed, kind = "Mersenne-Twister", normal.kind = "Inversion", sample.kind = "Rejection")
  force(kode)
}

# ----------------------------------------------------------------------- PLS --

gagal <- function(f) inherits(f, "pls_gagal")
pls_gagal <- function(...) structure(list(pesan = paste0(...)), class = "pls_gagal")

# M^(-1) v, atau NULL bila M singular
ref_selesaikan <- function(M, v) {
  if (any(!is.finite(M)) || qr(M, tol = 1e-10)$rank < ncol(M)) return(NULL)
  solve(M, v)
}

# X: matriks mentah satu sampel (boleh NA). Mengembalikan W, L, B, T, Y, Z
# atau objek berkelas "pls_gagal".
pls <- function(X, model, tol = 1e-12, maks_iter = 5000, w_awal = NULL) {
  A <- ref_struktur(model)
  nama <- rownames(A); q <- length(nama)
  X <- X[, unlist(model$blocks, use.names = FALSE), drop = FALSE]
  n <- nrow(X)
  prediktor <- lapply(nama, function(j) nama[A[j, ] == 1])
  penerus   <- lapply(nama, function(j) nama[A[, j] == 1])
  names(prediktor) <- names(penerus) <- nama
  terbesar <- max(lengths(prediktor), lengths(model$blocks)[model$mode[nama] == "B"])
  if (n < 3 || n <= terbesar) return(pls_gagal("ukuran sampel terlalu kecil: n = ", n))

  # (1) mean replacement dengan mean sampel ini
  kosong <- colSums(!is.na(X)) == 0
  if (any(kosong)) return(pls_gagal("kolom seluruhnya NA: ", toString(colnames(X)[kosong])))
  X <- ref_imputasi(X)

  # (2) pembakuan
  sdx <- apply(X, 2, sd)
  konstan <- sdx <= 1e-10 * apply(abs(X), 2, max)
  if (any(konstan)) return(pls_gagal("indikator konstan: ", toString(colnames(X)[konstan])))
  Z <- sweep(sweep(X, 2, colMeans(X)), 2, sdx, "/")

  # weight blok j dibakukan sehingga var(Z_j w_j) = 1
  bakukan <- function(w, j) w / sd(drop(Z[, model$blocks[[j]], drop = FALSE] %*% w))

  W <- matrix(0, ncol(Z), q, dimnames = list(colnames(Z), nama))
  for (j in nama) {
    k <- model$blocks[[j]]
    W[k, j] <- bakukan(if (is.null(w_awal)) rep(1, length(k)) else w_awal[k], j)
  }
  if (any(!is.finite(W))) return(pls_gagal("weight awal memberi skor tanpa ragam"))

  # (3) iterasi path weighting scheme
  konvergen <- FALSE
  for (iter in seq_len(maks_iter)) {
    Y <- Z %*% W
    RY <- cor(Y)
    W_baru <- 0 * W
    for (j in nama) {
      e <- setNames(numeric(q), nama)           # inner weight
      e[penerus[[j]]] <- RY[penerus[[j]], j]    # penerus: korelasi
      p <- prediktor[[j]]                       # pendahulu: koefisien regresi
      if (length(p)) {
        b <- ref_selesaikan(RY[p, p, drop = FALSE], RY[p, j])
        if (is.null(b)) return(pls_gagal("matriks singular: prediktor ", j))
        e[p] <- b
      }
      proksi <- drop(Y %*% e)
      k <- model$blocks[[j]]
      w <- drop(cov(Z[, k, drop = FALSE], proksi))                  # Mode A
      if (model$mode[[j]] == "B") {                                 # Mode B
        w <- ref_selesaikan(cor(Z[, k, drop = FALSE]), w)
        if (is.null(w)) return(pls_gagal("matriks singular: blok Mode B ", j))
      }
      w <- bakukan(w, j)
      if (any(!is.finite(w))) return(pls_gagal("weight tidak terdefinisi: ", j))
      W_baru[k, j] <- w
    }
    beda <- max(abs(W_baru - W))
    W <- W_baru
    if (beda < tol) { konvergen <- TRUE; break }
  }
  if (!konvergen) return(pls_gagal("tidak konvergen dalam ", maks_iter, " iterasi"))

  # (4) orientasi: jumlah loading tiap blok harus positif
  Y <- Z %*% W
  L <- 0 * W
  for (j in nama) {
    k <- model$blocks[[j]]
    L[k, j] <- cor(Z[, k, drop = FALSE], Y[, j])
    if (sum(L[k, j]) < 0) { W[, j] <- -W[, j]; L[, j] <- -L[, j]; Y[, j] <- -Y[, j] }
  }

  # (5) OLS antarskor; skor baku sehingga koefisien diperoleh dari korelasi
  RY <- cor(Y)
  B <- 0 * A
  for (j in nama[lengths(prediktor) > 0]) {
    p <- prediktor[[j]]
    b <- ref_selesaikan(RY[p, p, drop = FALSE], RY[p, j])
    if (is.null(b)) return(pls_gagal("matriks singular: prediktor ", j))
    B[j, p] <- b
  }
  list(W = W, L = L, B = B, T = solve(diag(q) - B) - diag(q), Y = Y, Z = Z, iter = iter)
}

pls_wajib <- function(X, model, label) {
  f <- pls(X, model)
  if (gagal(f)) stop("estimasi ", label, " gagal: ", f$pesan, call. = FALSE)
  f
}

ref_arah_tak_tentu <- function(f) colnames(f$L)[abs(colSums(f$L)) < 1e-6]

# ------------------------------------------------------ kelompok dan permutasi --

# group: vektor sepanjang baris data, atau nama satu kolom data.
# Kelompok 1 = level pertama (factor) atau nilai terkecil menurut sort().
ref_susun <- function(data, model, group) {
  if (length(group) == 1 && nrow(data) > 1) group <- as.data.frame(data)[[group]]
  if (length(group) != nrow(data)) stop("panjang group tidak sama dengan banyak baris")
  if (anyNA(group)) stop("group tidak boleh memuat NA")
  g <- droplevels(as.factor(group))
  if (nlevels(g) != 2) stop("group harus memiliki tepat dua nilai")
  X <- ref_matriks(data, model)
  i1 <- which(g == levels(g)[1]); i2 <- which(g == levels(g)[2])
  list(X = X[c(i1, i2), , drop = FALSE], n1 = length(i1), n2 = length(i2), label = levels(g))
}

# R x N. perm boleh diberikan dari luar; nomor baris mengacu pada data TERSUSUN.
ref_buat_permutasi <- function(N, R, seed, perm = NULL) {
  if (is.null(perm))
    perm <- ref_dengan_seed(seed, t(vapply(seq_len(R), function(r) sample.int(N), integer(N))))
  if (ncol(perm) != N || any(apply(perm, 1, function(p) any(sort(p) != seq_len(N)))))
    stop("setiap baris perm harus memuat 1..N tepat satu kali")
  perm
}

# ---------------------------------------------------------------- A-11 MICOM --

ref_c <- function(a, b, S) {
  sum(a * (S %*% b)) / sqrt(sum(a * (S %*% a)) * sum(b * (S %*% b)))
}

ref_L3 <- function(Y, i1) {
  Y1 <- Y[i1, , drop = FALSE]; Y2 <- Y[-i1, , drop = FALSE]
  list(mean = colMeans(Y1) - colMeans(Y2),
       var  = log(apply(Y1, 2, var)) - log(apply(Y2, 2, var)))
}

ref_p_c <- function(c, c_acak) (1 + sum(c_acak <= c + TOL)) / (1 + length(c_acak))

ref_p_dua_ekor <- function(d, d_acak) {
  ekor <- min(sum(d_acak <= d + TOL), sum(d_acak >= d - TOL))
  min(1, 2 * (1 + ekor) / (1 + length(d_acak)))
}

ref_ci <- function(d_acak, alfa) {
  R <- length(d_acak); k2 <- floor(alfa / 2 * (R + 1) + 1e-9)
  if (k2 < 1) return(c(NA_real_, NA_real_))
  sort(d_acak)[c(k2, R + 1 - k2)]
}

# L1: jawaban pengguna atas configural invariance (TRUE/FALSE), NA = belum dijawab
ref_micom <- function(data, model, group, R = 5000, seed = 1, alfa = 0.05,
                      L1 = NA, perm = NULL) {
  s <- ref_susun(data, model, group)                                  # langkah 1
  X <- s$X; N <- nrow(X); satu <- seq_len(s$n1); nama <- names(model$blocks); q <- length(nama)
  if (!is.null(perm)) R <- nrow(perm)
  if (R < 39) stop("R minimal 39")
  f1 <- pls_wajib(X[satu, , drop = FALSE], model, paste("kelompok", s$label[1]))  # langkah 2
  f2 <- pls_wajib(X[-satu, , drop = FALSE], model, paste("kelompok", s$label[2]))
  f0 <- pls_wajib(X, model, "gabungan")                               # langkah 3
  S <- cor(f0$Z)
  hitung_c <- function(a, b) vapply(nama, function(j) ref_c(a$W[, j], b$W[, j], S), 0)
  c_obs <- hitung_c(f1, f2)                                           # langkah 4
  d <- ref_L3(f0$Y, satu)                                             # langkah 5
  P <- ref_buat_permutasi(N, R, seed, perm)                           # langkah 6

  c_acak <- m_acak <- v_acak <- matrix(NA_real_, R, q, dimnames = list(NULL, nama))
  for (r in seq_len(R)) {                                             # langkah 7
    i1 <- P[r, satu]; i2 <- P[r, -satu]
    l3 <- ref_L3(f0$Y, i1)
    m_acak[r, ] <- l3$mean; v_acak[r, ] <- l3$var
    a <- pls(X[i1, , drop = FALSE], model)
    b <- pls(X[i2, , drop = FALSE], model)
    if (!gagal(a) && !gagal(b)) c_acak[r, ] <- hitung_c(a, b)
  }
  c_sah <- c_acak[!is.na(c_acak[, 1]), , drop = FALSE]
  Rs <- nrow(c_sah); F <- R - Rs

  p_c <- vapply(nama, function(j) ref_p_c(c_obs[[j]], c_sah[, j]), 0)  # langkah 8
  p_maks <- (p_c * (1 + Rs) + F) / (1 + R)
  k <- floor(alfa * (Rs + 1) + 1e-9)
  kritis <- vapply(nama, function(j) if (k < 1) NA_real_ else sort(c_sah[, j])[k], 0)
  p_mean <- vapply(nama, function(j) ref_p_dua_ekor(d$mean[[j]], m_acak[, j]), 0) # langkah 9
  p_var  <- vapply(nama, function(j) ref_p_dua_ekor(d$var[[j]],  v_acak[, j]), 0)
  ci_mean <- t(vapply(nama, function(j) ref_ci(m_acak[, j], alfa), c(0, 0)))
  ci_var  <- t(vapply(nama, function(j) ref_ci(v_acak[, j], alfa), c(0, 0)))

  # NA = tidak dapat diputuskan karena permutasi terlalu sedikit untuk alfa ini
  lolos_L2  <- if (k < 1) setNames(rep(NA, q), nama) else p_c > alfa + 1e-12
  bisa_L3   <- floor(alfa / 2 * (R + 1) + 1e-9) >= 1
  lolos_L3a <- if (bisa_L3) p_mean > alfa + 1e-12 else setNames(rep(NA, q), nama)
  lolos_L3b <- if (bisa_L3) p_var > alfa + 1e-12 else setNames(rep(NA, q), nama)

  status <- setNames(rep("tidak dapat diputuskan", q), nama)          # langkah 10
  for (j in nama) {
    if (isFALSE(L1) || isFALSE(lolos_L2[[j]])) status[j] <- "tidak"
    else if (isTRUE(lolos_L2[[j]]))
      status[j] <- if (isTRUE(lolos_L3a[[j]] && lolos_L3b[[j]])) "full" else "partial"
  }

  w <- character()
  if (is.na(L1)) w <- c(w, "L1 (configural) belum dinyatakan pengguna; status bersyarat pada L1")
  if (any(c_obs < 0)) w <- c(w, paste("arah konstruk berlawanan:", toString(nama[c_obs < 0])))
  tunggal <- nama[lengths(model$blocks) == 1]
  if (length(tunggal)) w <- c(w, paste("L2 tidak informatif (satu indikator):", toString(tunggal)))
  miring <- unique(unlist(lapply(list(f1, f2, f0), ref_arah_tak_tentu)))
  if (length(miring)) w <- c(w, paste("arah konstruk tak tentu:", toString(miring)))
  if (k < 1) w <- c(w, "L2 tidak dapat diputuskan: R_sah terlalu kecil")
  if (!bisa_L3) w <- c(w, "L3 tidak dapat diputuskan: R terlalu kecil untuk alfa")
  if (F / R > 0.05 || any((p_c <= alfa) != (p_maks <= alfa)))
    w <- c(w, "hasil L2 bergantung pada run gagal")

  list(c = c_obs, kritis_c = kritis, p_c = p_c, p_maks = p_maks,
       d_mean = d$mean, ci_mean = ci_mean, p_mean = p_mean,
       d_var = d$var, ci_var = ci_var, p_var = p_var,
       lolos_L2 = lolos_L2, lolos_L3a = lolos_L3a, lolos_L3b = lolos_L3b,
       L1 = L1, status = status, R_sah = Rs, F = F, n1 = s$n1, n2 = s$n2,
       kelompok = s$label, seed = seed, peringatan = w,
       acak = list(c = c_sah, mean = m_acak, var = v_acak),
       estimasi = list(f1 = f1, f2 = f2, f0 = f0, S = S))
}

# ------------------------------------------------ A-12 permutation test jalur --

# Vektor parameter dengan urutan yang hanya bergantung pada model
ref_theta <- function(f, model, parameter = "jalur") {
  nama <- names(model$blocks)
  A <- ref_struktur(model)
  ambil <- function(M, pola, awalan, panah) {
    idx <- which(pola, arr.ind = TRUE)
    setNames(M[idx], paste0(awalan, colnames(M)[idx[, 2]], panah, rownames(M)[idx[, 1]]))
  }
  capai <- solve(diag(length(nama)) - A) - diag(length(nama))  # banyak lintasan i -> j
  blok <- outer(rownames(f$W), nama,
                Vectorize(function(k, j) k %in% model$blocks[[j]]))
  unlist(lapply(parameter, function(x) switch(x,
    jalur   = ambil(f$B, A == 1, "", "->"),
    total   = ambil(f$T, capai > 0.5, "total:", "->"),
    weight  = ambil(f$W, blok, "weight:", ":"),
    loading = ambil(f$L, blok, "loading:", ":"),
    stop("parameter tidak dikenal: ", x))))
}

ref_hitung_ekstrem <- function(d, d_acak, arah) switch(arah,
  "dua sisi" = sum(abs(d_acak) >= abs(d) - TOL),
  "b1>b2"    = sum(d_acak >= d - TOL),
  "b1<b2"    = sum(d_acak <= d + TOL),
  stop("arah tidak dikenal: ", arah))

ref_permutation <- function(data, model, group, R = 5000, seed = 1, alfa = 0.05,
                            arah = "dua sisi", parameter = "jalur",
                            micom_lolos = NA, perm = NULL) {
  s <- ref_susun(data, model, group)                                  # langkah 1
  X <- s$X; N <- nrow(X); satu <- seq_len(s$n1)
  if (!is.null(perm)) R <- nrow(perm)
  f1 <- pls_wajib(X[satu, , drop = FALSE], model, paste("kelompok", s$label[1]))  # langkah 2
  f2 <- pls_wajib(X[-satu, , drop = FALSE], model, paste("kelompok", s$label[2]))
  b1 <- ref_theta(f1, model, parameter); b2 <- ref_theta(f2, model, parameter)
  d <- b1 - b2
  P <- ref_buat_permutasi(N, R, seed, perm)                           # langkah 3

  D <- matrix(NA_real_, R, length(d), dimnames = list(NULL, names(d)))
  tak_tentu <- 0
  for (r in seq_len(R)) {                                             # langkah 4
    a <- pls(X[P[r, satu], , drop = FALSE], model)
    b <- pls(X[P[r, -satu], , drop = FALSE], model)
    if (gagal(a) || gagal(b)) next
    if (length(c(ref_arah_tak_tentu(a), ref_arah_tak_tentu(b)))) tak_tentu <- tak_tentu + 1
    D[r, ] <- ref_theta(a, model, parameter) - ref_theta(b, model, parameter)
  }
  D <- D[!is.na(D[, 1]), , drop = FALSE]
  Rs <- nrow(D); F <- R - Rs

  ekstrem <- vapply(names(d), function(m) ref_hitung_ekstrem(d[[m]], D[, m], arah), 0)
  p <- (1 + ekstrem) / (1 + Rs)                                       # langkah 5
  p_maks <- (1 + ekstrem + F) / (1 + R)
  k <- floor(alfa * (Rs + 1) + 1e-9)                                  # langkah 6
  h <- vapply(names(d), function(m)
    if (k < 1 || arah != "dua sisi") NA_real_ else sort(abs(D[, m]), decreasing = TRUE)[k], 0)

  w <- character()
  if (!isTRUE(micom_lolos)) w <- c(w, "MICOM belum dijalankan atau tidak mencapai partial")
  if (choose(N, s$n1) < R + 1) w <- c(w, "susunan label terbatas")
  if (k < 1) w <- c(w, "tidak dapat diputuskan: R_sah terlalu kecil")
  if (F / R > 0.05 || any((p <= alfa) != (p_maks <= alfa))) w <- c(w, "hasil bergantung pada run gagal")
  if (tak_tentu) w <- c(w, paste("arah konstruk tak tentu pada", tak_tentu, "run"))

  list(b1 = b1, b2 = b2, d = d, p = p, p_maks = p_maks,               # langkah 7
       daerah_terima = cbind(bawah = -h, atas = h),
       tolak = if (k < 1) rep(NA, length(p)) else p <= alfa + 1e-12,
       banyak_uji = length(d), R_sah = Rs, F = F, n1 = s$n1, n2 = s$n2,
       kelompok = s$label, seed = seed,
       definisi_p = paste0("(1+B)/(1+R_sah), ", arah), peringatan = w, acak = D)
}

# --------------------------------------------------------- A-13 bootstrap MGA --

# Langkah 1-4: estimasi bootstrap kelompok ke-g. Baris gagal berisi NA.
# X: data satu kelompok; indeks (J x n) boleh diberikan dari luar.
ref_bootstrap <- function(X, model, J = 5000, seed = 1, g = 1, parameter = "jalur", indeks = NULL) {
  X <- ref_matriks(X, model); n <- nrow(X)
  f <- pls_wajib(X, model, paste("kelompok", g))
  if (is.null(indeks)) {
    sub <- ref_dengan_seed(seed, sample.int(.Machine$integer.max, 2))[g]  # substream per kelompok
    indeks <- ref_dengan_seed(sub, matrix(sample.int(n, J * n, replace = TRUE), J, n, byrow = TRUE))
  }
  J <- nrow(indeks)
  theta <- ref_theta(f, model, parameter)
  draws <- matrix(NA_real_, J, length(theta), dimnames = list(NULL, names(theta)))
  balik <- setNames(numeric(ncol(f$W)), colnames(f$W))
  Rg <- cor(f$Z)
  for (j in seq_len(J)) {
    h <- pls(X[indeks[j, ], , drop = FALSE], model)
    if (gagal(h)) next
    draws[j, ] <- ref_theta(h, model, parameter)
    balik <- balik + (diag(t(h$W) %*% Rg %*% f$W) < 0)
  }
  F <- sum(is.na(draws[, 1]))
  w <- character()
  if (any(balik / J > 0.01)) w <- c(w, "sebaran bisa bermodus dua: arah konstruk sering berbalik")
  if (F / J > 0.05) w <- c(w, "lebih dari 5% run bootstrap gagal")
  if (F / J > 0.5) stop("lebih dari 50% run bootstrap gagal")
  list(theta = theta, draws = draws, F = F, balik = balik, n = n, indeks = indeks, peringatan = w)
}

# Langkah 5-9. draws1, draws2: matriks J x P (satu kolom per parameter) atau vektor.
# KEPUTUSAN PENGGUNA: pasangan seri dihitung setengah (Theta(0) = 1/2).
# Versi 2009 persis (Theta(0) = 0) ikut dilaporkan pada P_12_2009 dan P_21_2009.
ref_mga <- function(draws1, draws2) {
  draws1 <- as.matrix(draws1); draws2 <- as.matrix(draws2)
  if (ncol(draws1) != ncol(draws2)) stop("banyak parameter kedua kelompok berbeda")
  if (!identical(colnames(draws1), colnames(draws2))) stop("nama atau urutan parameter berbeda")
  draws1 <- draws1[rowSums(is.na(draws1)) == 0, , drop = FALSE]
  draws2 <- draws2[rowSums(is.na(draws2)) == 0, , drop = FALSE]
  J1 <- nrow(draws1); J2 <- nrow(draws2)
  if (min(J1, J2) < 2) stop("run bootstrap sah kurang dari dua")

  hasil <- lapply(seq_len(ncol(draws1)), function(m) {
    b1 <- draws1[, m]; b2 <- draws2[, m]
    u <- 2 * mean(b1) - b1                                            # cerminan
    v <- 2 * mean(b2) - b2
    lebih <- sum(vapply(u, function(x) sum(v < x - TOL), 0)) / (J1 * J2)
    seri  <- sum(vapply(u, function(x) sum(abs(v - x) <= TOL), 0)) / (J1 * J2)
    P12 <- 1 - lebih - seri / 2
    data.frame(m1 = mean(b1), m2 = mean(b2), se1 = sd(b1), se2 = sd(b2),
               P_12 = P12, P_21 = lebih + seri / 2, p2 = 2 * min(P12, 1 - P12), seri = seri,
               P_12_2009 = 1 - lebih, P_21_2009 = lebih + seri,
               dapat_diuji = sd(b1) > TOL || sd(b2) > TOL)
  })
  tabel <- do.call(rbind, hasil)
  if (!is.null(colnames(draws1))) rownames(tabel) <- colnames(draws1)
  batas <- 1 / min(J1, J2)
  tampil <- function(p) ifelse(p < 1e-12, paste0("< ", format(batas)), format(p))

  w <- character()
  if (min(J1, J2) < 100) w <- c(w, "J sah < 100: jangan menarik simpulan")
  else if (min(J1, J2) < 1000) w <- c(w, "J sah < 1000: ketelitian terbatas")
  if (any(tabel$seri > 0.001)) w <- c(w, "ada pasangan seri (dihitung setengah)")
  if (any(!tabel$dapat_diuji)) w <- c(w, "ragam bootstrap nol: tak dapat diuji")
  list(tabel = tabel, tampil = data.frame(P_12 = tampil(tabel$P_12), P_21 = tampil(tabel$P_21),
                                          p2 = tampil(tabel$p2), row.names = rownames(tabel)),
       J1_sah = J1, J2_sah = J2, versi = "2009, seri dihitung setengah", peringatan = w)
}

# ----------------------------------------------------------------- A-14 IPMA --

# Langkah 4 untuk satu blok: weight baku w -> weight tak baku berjumlah satu
ref_weight_tak_baku <- function(w, Xs, nama = "") {
  a <- w / apply(Xs, 2, sd)
  if (sum(a) <= 1e-8 * sum(abs(a))) stop("composite tak dapat dinormalkan: ", nama, call. = FALSE)
  a / sum(a)
}

ref_kuadran <- function(importance, performance, garis) {
  if (length(importance) < 2) return(rep(NA_character_, length(importance)))
  dx <- importance - garis[["x"]]; dy <- performance - garis[["y"]]
  hasil <- paste0("importance ", ifelse(dx > 0, "tinggi", "rendah"),
                  ", performance ", ifelse(dy > 0, "tinggi", "rendah"))
  hasil[dx > 0 & dy < 0] <- "prioritas"
  hasil[abs(dx) < 1e-10 | abs(dy) < 1e-10] <- "pada garis"
  hasil
}

# limits: matriks (min, max) dengan nama baris = indikator, atau "amatan".
# target: bila NULL, dipakai satu-satunya konstruk endogen tanpa penerus.
ref_ipma <- function(data, model, limits, target = NULL) {
  X <- ref_matriks(data, model)
  A <- ref_struktur(model); nama <- rownames(A); q <- length(nama)
  w <- character()
  if (is.null(target)) {
    target <- nama[rowSums(A) > 0 & colSums(A) == 0]
    if (length(target) != 1) stop("target harus disebut; calon: ", toString(target))
  }
  if (!target %in% nama || sum(A[target, ]) == 0) stop("target harus konstruk endogen")

  # 1. batas
  sumber <- "teoretis"
  if (identical(limits, "amatan")) {
    sumber <- "amatan"; w <- c(w, "batas skala diambil dari data amatan")
    f <- pls_wajib(X, model, "IPMA")           # kolom konstan atau kosong berhenti di sini
    limits <- t(apply(X, 2, range, na.rm = TRUE))
  }
  limits <- as.matrix(limits)
  if (!all(colnames(X) %in% rownames(limits))) stop("batas tidak lengkap")
  limits <- limits[colnames(X), , drop = FALSE]
  bawah <- limits[, 1]; atas <- limits[, 2]
  if (anyNA(limits) || any(bawah >= atas)) stop("batas harus memenuhi min < max")
  luar <- which(sweep(X, 2, bawah) < 0 | sweep(X, 2, atas) > 0, arr.ind = TRUE)
  if (nrow(luar)) stop("nilai di luar batas: ",
    paste0("baris ", luar[, 1], " kolom ", colnames(X)[luar[, 2]], collapse = "; "))

  f <- pls_wajib(X, model, "IPMA")                                    # 2
  Xs <- ref_imputasi(100 * sweep(sweep(X, 2, bawah), 2, atas - bawah, "/"))  # 3
  G <- 0 * f$W                                                        # 4
  for (j in nama) {
    k <- model$blocks[[j]]
    G[k, j] <- ref_weight_tak_baku(f$W[k, j], Xs[, k, drop = FALSE], j)
  }
  negatif <- rownames(f$W)[rowSums(f$W < 0) > 0]
  if (length(negatif)) w <- c(w, paste("weight negatif:", toString(negatif)))
  Y <- Xs %*% G                                                       # 5
  perf <- colMeans(Y)                                                 # 6
  sdY <- apply(Y, 2, sd)
  Bu <- f$B * outer(sdY, 1 / sdY)                                     # 7
  for (j in nama[rowSums(A) > 0]) {
    p <- nama[A[j, ] == 1]
    ols <- qr.coef(qr(cbind(1, Y[, p, drop = FALSE])), Y[, j])
    if (max(abs(ols[-1] - Bu[j, p])) > 1e-8) stop("galat internal: konversi jalur tidak sama dengan OLS")
    if (j == target) intersep_ols <- ols[[1]]
  }
  Tu <- solve(diag(q) - Bu) - diag(q)                                 # 8
  H <- character(); tepi <- target                                    # 9: semua leluhur target
  while (length(tepi)) {
    tepi <- setdiff(nama[colSums(A[tepi, , drop = FALSE]) > 0], H)
    H <- c(H, tepi)
  }
  H <- nama[nama %in% H]
  konstruk <- data.frame(nama = H, importance = Tu[target, H], performance = perf[H],
                         langsung = Bu[target, H], total_baku = f$T[target, H], row.names = H)
  indikator <- do.call(rbind, lapply(H, function(i) {                 # 10
    k <- model$blocks[[i]]
    data.frame(nama = k, konstruk = i, g = G[k, i], importance = G[k, i] * Tu[target, i],
               performance = colMeans(Xs[, k, drop = FALSE]), row.names = k)
  }))
  garis     <- c(x = mean(konstruk$importance),  y = mean(konstruk$performance))   # 11
  garis_ind <- c(x = mean(indikator$importance), y = mean(indikator$performance))
  konstruk$kuadran  <- ref_kuadran(konstruk$importance, konstruk$performance, garis)
  indikator$kuadran <- ref_kuadran(indikator$importance, indikator$performance, garis_ind)
  if (length(H) < 3) w <- c(w, paste("hanya", length(H), "konstruk pada peta: kuadran kurang bermakna"))
  intersep <- perf[[target]] - sum(Bu[target, ] * perf)               # 12
  if (abs(intersep - intersep_ols) > 1e-6) stop("galat internal: intersep tidak sama dengan OLS")

  list(konstruk = konstruk, indikator = indikator, garis = garis, garis_indikator = garis_ind,
       target = target, perf_sasaran = perf[[target]], intersep = intersep,
       sumber_batas = sumber, peringatan = w,
       rinci = list(G = G, Y = Y, Bu = Bu, Tu = Tu, perf = perf, Xs = Xs, pls = f))
}
