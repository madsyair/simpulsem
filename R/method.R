# Kontrak metode analisis (ADR-010). Satu metode adalah satu berkas method-*.R
# yang didaftarkan di analysis_methods(). Isinya:
#   key, title  nama di pengaturan dan nama yang dibaca pengguna
#   defaults    pengaturan beserta nilai bawaannya; pengaturan lain ditolak
#   check()     memeriksa nilai pengaturan milik metode itu
#   estimate()  estimasi dari data, model, dan pengaturan
#   crosscheck  baris R yang membandingkan hasilnya dengan paket lain
# Hasil estimate() berupa objek kelas sendiri, misalnya "pls_fit", dengan dua
# method S3: refit() menghitung ulang pada sampel lain (bootstrap, permutasi,
# PLSpredict), dan provides() menyebut apa yang tersedia di hasilnya. Modul
# hanya dipasang bila semua `needs`-nya ada di provides().
analysis_method <- function(key, title, defaults, check, estimate, crosscheck = NULL) {
  list(key = key, title = title, defaults = defaults, check = check, estimate = estimate, crosscheck = crosscheck)
}

refit <- function(fit, x, model = fit$model, start = fit) UseMethod("refit")
provides <- function(fit) UseMethod("provides")
