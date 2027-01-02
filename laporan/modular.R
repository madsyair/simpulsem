# Mengukur modularitas dari kode: siapa memakai siapa antar file, untuk R dan JavaScript.
# Dipakai hitung.R; hasilnya h$modular.
lapisan_r <- list(
  "Dasar" = c("utils", "language", "thresholds"),
  "Data dan model" = c("data", "prepare", "model", "parameters", "settings", "example"),
  "Hitung" = c("algorithm", "consistent", "estimate", "quality", "bootstrap", "groups", "many-groups", "predict", "ipma", "assumptions", "method", "method-pls", "methods", "nca", "copula", "redundancy", "extras", "compare"),
  "Kontrak modul" = "modules",
  "Modul analisis" = c("module-solution", "module-assumptions", "module-measurement", "module-structural", "module-moderation",
              "module-mediation", "module-prediction", "module-ipma", "module-groups", "module-nca", "module-copula", "module-redundancy", "module-comparison"),
  "Penyusun hasil" = c("registry", "interpret", "answers", "analysis", "report", "crosscheck"),
  "Jembatan web" = "webapp"
)
# Nama global yang benar-benar dipakai sebuah ekspresi; argumen dan variabel lokal tidak dihitung.
pemakaian <- function(e) {
  if (is.call(e) && identical(e[[1]], as.name("<-"))) e <- e[[3]]
  if (is.call(e) && identical(e[[1]], as.name("function"))) codetools::findGlobals(eval(e), merge = TRUE) else all.names(e)
}
kait_r <- function() {
  file <- list.files("R", "\\.R$", full.names = TRUE)
  isi <- lapply(file, function(f) as.list(parse(f, keep.source = FALSE)))
  nama <- sub("\\.R$", "", basename(file))
  buat <- lapply(isi, function(x) unlist(lapply(x, function(e) if (is.call(e) && identical(e[[1]], as.name("<-")) && is.name(e[[2]])) as.character(e[[2]]))))
  pemilik <- stats::setNames(rep(nama, lengths(buat)), unlist(buat))
  kait <- do.call(rbind, Map(function(x, dari) {
    pakai <- intersect(unique(unlist(lapply(x, pemakaian))), names(pemilik))
    ke <- unname(pemilik[pakai])
    data.frame(dari = rep(dari, sum(ke != dari)), ke = ke[ke != dari], fungsi = pakai[ke != dari])
  }, isi, nama))
  list(nama = nama, kait = kait, baris = vapply(file, function(f) length(readLines(f)), 0L, USE.NAMES = FALSE), fungsi = lengths(buat))
}
kait_js <- function() {
  file <- list.files("app/js", "\\.js$", full.names = TRUE, recursive = TRUE)
  sebutan <- function(f) sub("\\.js$", "", substring(f, nchar("app/js/") + 1))
  kait <- do.call(rbind, lapply(file, function(f) {
    baris <- readLines(f)
    m <- sub("^from '(.*)\\.js'$", "\\1", regmatches(baris, regexpr("from '\\.\\.?/[a-z/-]+\\.js'", baris)))
    asal <- dirname(sebutan(f))
    ke <- ifelse(startsWith(m, "../"), substring(m, 4), paste0(if (asal != ".") paste0(asal, "/"), substring(m, 3)))
    data.frame(dari = rep(sebutan(f), length(ke)), ke = ke)
  }))
  kait <- kait[kait$ke %in% sebutan(file), ] # tanpa pustaka WebR
  list(nama = sebutan(file), kait = kait, baris = vapply(file, function(f) length(readLines(f)), 0L, USE.NAMES = FALSE))
}
# Kelompok file yang saling bergantung (lebih dari satu file) lewat keterjangkauan.
putaran <- function(nama, kait) {
  a <- matrix(FALSE, length(nama), length(nama), dimnames = list(nama, nama))
  a[as.matrix(unique(kait[c("dari", "ke")]))] <- TRUE
  repeat { b <- a | (a %*% a > 0); if (identical(b, a)) break; a <- b }
  saling <- a & t(a)
  unique(Filter(function(x) length(x) > 1, lapply(nama, function(n) nama[saling[n, ]])))
}
ukur_modular <- function() {
  r <- kait_r(); js <- kait_js()
  tingkat <- stats::setNames(rep(seq_along(lapisan_r), lengths(lapisan_r)), unlist(lapisan_r))
  stopifnot(setequal(names(tingkat), r$nama))
  naik <- unique(r$kait[tingkat[r$kait$dari] < tingkat[r$kait$ke], ])
  ringkas <- function(x) {
    u <- unique(x$kait[c("dari", "ke")])
    data.frame(file = x$nama, baris = x$baris, memakai = as.integer(table(factor(u$dari, x$nama))), dipakai = as.integer(table(factor(u$ke, x$nama))))
  }
  list(r = ringkas(r), js = ringkas(js), naik = naik, putaran_r = putaran(r$nama, r$kait), putaran_js = putaran(js$nama, js$kait),
       lapisan = data.frame(lapisan = names(lapisan_r), file = vapply(lapisan_r, paste, "", collapse = ", "), n = lengths(lapisan_r), row.names = NULL))
}
