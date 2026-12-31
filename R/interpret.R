# Ambang evaluasi. Sumber: Hair dkk. (2019, 2022), Henseler dkk. (2015),
# Kock dan Hadaya (2018). Ambang adalah pedoman, bukan hukum.
LOADING_GOOD <- 0.708
LOADING_WEAK <- 0.4
RELIABILITY_GOOD <- 0.7
RELIABILITY_REDUNDANT <- 0.95
AVE_GOOD <- 0.5
HTMT_STRICT <- 0.85
HTMT_LOOSE <- 0.9
VIF_IDEAL <- 3
VIF_LIMIT <- 5
SAMPLE_CONSTANT <- 2.486 # uji satu sisi, alfa 5%, kuasa 80%

finding <- function(status, title, text) list(status = status, title = title, text = text)

#' Menilai hasil dalam bahasa sehari-hari
#'
#' Setiap temuan berisi status, judul, dan penjelasan apa artinya serta apa
#' yang sebaiknya dilakukan. Penilaian ini membantu membaca hasil, tetapi
#' tidak menggantikan pertimbangan teori.
#'
#' @param fit Hasil [estimate_pls()].
#' @param bootstrap Hasil [bootstrap_pls()] atau `NULL`.
#' @param prediction Hasil [predict_pls()] atau `NULL`.
#' @return Daftar temuan; `status` bernilai `"ok"`, `"warn"`, `"bad"`, atau
#'   `"info"`.
#' @examples
#' contoh <- example_survey(100)
#' interpret_pls(estimate_pls(contoh$data, contoh$model))[[1]]
#' @export
interpret_pls <- function(fit, bootstrap = NULL, prediction = NULL) {
  c(
    judge_solution(fit), judge_sample(fit), judge_loadings(fit), judge_reliability(fit),
    judge_htmt(fit, bootstrap), judge_formative(fit, bootstrap), judge_inner_vif(fit),
    judge_paths(fit, bootstrap), judge_prediction(fit, prediction),
    list(finding("info", "Batas kesimpulan", paste(
      "PLS-SEM menunjukkan hubungan yang sesuai dengan model, bukan bukti sebab-akibat.",
      "Arah panah berasal dari teori Anda, bukan dari data."
    )))
  )
}

judge_solution <- function(fit) {
  if (!fit$converged) {
    return(list(finding("bad", "Algoritma tidak konvergen",
                        "Jangan menafsirkan hasil ini. Periksa indikator yang hampir sama atau sampel yang terlalu kecil.")))
  }
  off_diagonal <- fit$correlation[lower.tri(fit$correlation)]
  if (any(abs(off_diagonal) > 1) || any(abs(fit$loadings) > 1 + 1e-8) || any(fit$r2 > 1)) {
    text <- paste("Ada korelasi, muatan, atau R\u00b2 di atas 1. Ini sering terjadi pada PLSc",
                  "bila dua konstruk hampir sama atau reliabilitasnya rendah.")
    return(list(finding("bad", "Solusi tidak wajar", text)))
  }
  list(finding("ok", "Perhitungan selesai dengan wajar",
               paste0("Algoritma konvergen setelah ", fit$iterations, " iterasi.")))
}

# Metode akar kuadrat terbalik (Kock & Hadaya, 2018).
judge_sample <- function(fit) {
  paths <- parameter_groups(fit)$paths
  detectable <- SAMPLE_CONSTANT / sqrt(fit$n)
  list(finding("info", "Ukuran sampel", sprintf(paste(
    "Dengan %d responden, koefisien sekitar %s atau lebih besar berpeluang 80%% terdeteksi",
    "(uji satu sisi, alfa 5%%). %d dari %d jalur di model ini lebih kecil daripada itu,",
    "jadi hasil yang tidak signifikan di jalur tersebut belum berarti pengaruhnya tidak ada."
  ), fit$n, number_id(detectable), sum(abs(paths) < detectable), length(paths))))
}

judge_loadings <- function(fit) {
  model <- fit$model
  reflective <- model$mode == "reflective" & lengths(model$block) > 1
  rows <- unlist(model$block[reflective])
  if (!length(rows)) return(list())
  values <- parameter_groups(fit)$loadings[rows]
  weak <- names(values)[values < LOADING_WEAK]
  middle <- names(values)[values >= LOADING_WEAK & values < LOADING_GOOD]
  if (length(weak)) {
    return(list(finding("bad", "Ada muatan indikator sangat rendah", paste0(
      quote_list(weak), " di bawah 0,40. Periksa apakah butirnya terbalik (perlu dikode ulang) atau tidak mengukur konstruknya."
    ))))
  }
  if (length(middle)) {
    return(list(finding("warn", "Ada muatan indikator di bawah 0,708", paste0(
      quote_list(middle), " berada di antara 0,40 dan 0,708. Hapus hanya bila AVE atau reliabilitas membaik dan makna konstruk tetap utuh."
    ))))
  }
  list(finding("ok", "Muatan indikator memadai", "Semua muatan reflektif mencapai 0,708."))
}

judge_reliability <- function(fit) {
  table <- fit$reliability
  if (!nrow(table)) return(list())
  low <- rownames(table)[table[, "rho_a"] < RELIABILITY_GOOD | table[, "rho_c"] < RELIABILITY_GOOD]
  high <- rownames(table)[table[, "rho_c"] > RELIABILITY_REDUNDANT]
  poor_ave <- rownames(table)[table[, "ave"] < AVE_GOOD]
  found <- list()
  if (length(low)) {
    found <- c(found, list(finding("warn", "Reliabilitas rendah", paste0(
      quote_list(low), " punya rho_A atau rho_C di bawah 0,70: butirnya kurang konsisten satu sama lain."
    ))))
  }
  if (length(high)) {
    found <- c(found, list(finding("warn", "Reliabilitas terlalu tinggi", paste0(
      quote_list(high), " di atas 0,95. Butirnya mungkin menanyakan hal yang sama dengan kata berbeda."
    ))))
  }
  if (length(poor_ave)) {
    found <- c(found, list(finding("warn", "Validitas konvergen belum cukup", paste0(
      quote_list(poor_ave), " punya AVE di bawah 0,50: konstruk menjelaskan kurang dari separuh ragam butirnya."
    ))))
  }
  if (length(found)) return(found)
  list(finding("ok", "Reliabilitas dan validitas konvergen memadai",
               "rho_A dan rho_C mencapai 0,70, dan AVE mencapai 0,50 pada semua konstruk reflektif."))
}

judge_htmt <- function(fit, bootstrap) {
  values <- parameter_groups(fit)$htmt
  if (!length(values)) return(list())
  severe <- names(values)[values >= HTMT_LOOSE]
  middle <- names(values)[values >= HTMT_STRICT & values < HTMT_LOOSE]
  if (length(severe)) {
    return(list(finding("bad", "Konstruk sulit dibedakan", paste0(
      "HTMT 0,90 atau lebih pada: ", quote_list(severe), ". Responden mungkin menganggap keduanya hal yang sama."
    ))))
  }
  if (length(middle)) {
    return(list(finding("warn", "HTMT di antara 0,85 dan 0,90", paste0(
      quote_list(middle), ". Batas ini hanya wajar bila kedua konstruk memang mirip secara konsep."
    ))))
  }
  list(finding("ok", "Validitas diskriminan memadai", "Semua HTMT di bawah 0,85."))
}

judge_formative <- function(fit, bootstrap) {
  model <- fit$model
  formative <- which(model$mode == "formative")
  if (!length(formative)) return(list())
  items <- model$item[unlist(model$block[formative])]
  vif <- outer_vif(fit$r, model)[items]
  collinear <- items[vif >= VIF_LIMIT]
  found <- if (length(collinear)) {
    list(finding("bad", "Indikator formatif saling tumpang tindih", paste0(
      quote_list(collinear), " punya VIF 5 atau lebih, sehingga bobotnya tidak dapat dipercaya."
    )))
  } else {
    list(finding("ok", "Kolinearitas indikator formatif terkendali", "Semua VIF di bawah 5."))
  }
  if (!is.null(bootstrap)) {
    weights <- bootstrap$tables$weights
    unsure <- items[includes_zero(weights[match(items, weights$parameter), ])]
    if (length(unsure)) {
      found <- c(found, list(finding("warn", "Bobot formatif belum meyakinkan", paste0(
        "Interval bobot ", quote_list(unsure), " memuat nol. Jangan langsung dihapus; lihat muatannya dan arti butirnya."
      ))))
    }
  }
  c(found, list(finding("info", "Konstruk formatif", paste(
    "Jangan menilai konstruk formatif dengan alfa, AVE, atau HTMT.",
    "Validitas konvergennya perlu diuji dengan analisis redundansi, yang belum tersedia di aplikasi ini."
  ))))
}

judge_inner_vif <- function(fit) {
  worst <- max(fit$vif, na.rm = TRUE)
  if (worst < VIF_IDEAL) return(list(finding("ok", "Prediktor tidak kolinear", "Semua VIF antarprediktor di bawah 3.")))
  status <- if (worst >= VIF_LIMIT) "bad" else "warn"
  list(finding(status, "Prediktor saling berkorelasi tinggi", sprintf(
    "VIF tertinggi %s. Koefisien jalur dapat berubah tanda atau membesar secara semu.", number_id(worst, 2)
  )))
}

includes_zero <- function(table) table$lower <= 0 & table$upper >= 0

judge_paths <- function(fit, bootstrap) {
  if (is.null(bootstrap)) {
    return(list(finding("info", "Signifikansi belum diuji", "Jalankan bootstrap untuk menilai ketidakpastian koefisien jalur.")))
  }
  table <- bootstrap$tables$paths
  uncertain <- includes_zero(table)
  percent <- number_id(100 * bootstrap$level, 0)
  found <- list()
  if (any(!uncertain)) {
    found <- c(found, list(finding("ok", "Jalur yang didukung data", paste0(
      "Interval kepercayaan ", percent, "% tidak memuat nol: ", quote_list(table$parameter[!uncertain]),
      ". Lihat juga besar pengaruhnya (f\u00b2), karena signifikan belum tentu penting."
    ))))
  }
  if (any(uncertain)) {
    found <- c(found, list(finding("warn", "Jalur yang belum didukung data", paste0(
      "Interval kepercayaan ", percent, "% memuat nol: ", quote_list(table$parameter[uncertain]),
      ". Ini bukan bukti bahwa pengaruhnya nol."
    ))))
  }
  if (bootstrap$failed > 0) {
    found <- c(found, list(finding("warn", "Sebagian sampel bootstrap gagal", sprintf(
      "%d dari %d sampel tidak dapat diestimasi dan tidak ikut dihitung.", bootstrap$failed, bootstrap$samples
    ))))
  }
  found
}

judge_prediction <- function(fit, prediction) {
  if (is.null(prediction)) return(list())
  if (all(prediction$q2_predict <= 0)) {
    return(list(finding("bad", "Tidak ada daya prediksi", "Prediksi model tidak lebih baik daripada menebak dengan rerata.")))
  }
  better <- mean(prediction$rmse_pls < prediction$rmse_lm)
  verdict <- if (better == 1) "tinggi" else if (better >= 0.5) "sedang" else if (better > 0) "rendah" else "tidak terlihat"
  list(finding("info", paste("Daya prediksi", verdict), sprintf(paste(
    "Galat PLS lebih kecil daripada regresi linear pada %d dari %d indikator.",
    "Q\u00b2predict positif pada %d indikator."
  ), sum(prediction$rmse_pls < prediction$rmse_lm), nrow(prediction), sum(prediction$q2_predict > 0))))
}

number_id <- function(x, digits = 3) {
  ifelse(is.na(x), "\u2013", formatC(x, format = "f", digits = digits, decimal.mark = ","))
}
