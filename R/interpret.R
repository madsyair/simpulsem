# Ambang evaluasi. Sumber: Cohen (1988), Hair dkk. (2019, 2022), Henseler dkk.
# (2015), Kock dan Hadaya (2018), Shmueli dkk. (2019), Zhao dkk. (2010).
# Ambang adalah pedoman, bukan hukum. Kalimat penilaian selalu dibentuk dari
# konstanta ini supaya angka dan teks tidak pernah berbeda.
LOADING_GOOD <- 0.708
LOADING_WEAK <- 0.4
RELIABILITY_GOOD <- 0.7
RELIABILITY_POOR <- 0.6
RELIABILITY_REDUNDANT <- 0.95
AVE_GOOD <- 0.5
HTMT_STRICT <- 0.85
HTMT_LOOSE <- 0.9
VIF_IDEAL <- 3
VIF_LIMIT <- 5
F2_SMALL <- 0.02
F2_MEDIUM <- 0.15
F2_LARGE <- 0.35
SRMR_GUIDE <- 0.08
MISSING_SHARE <- 0.05
BAD_DRAW_SHARE <- 0.05
POWER <- 0.8

finding <- function(status, title, text, table = NULL) {
  list(status = status, title = title, text = text, table = table)
}

#' Menilai hasil dalam bahasa sehari-hari
#'
#' Penilaian mengikuti urutan baku: sah tidaknya solusi, model pengukuran,
#' lalu model struktural. Bila pengukuran bermasalah, hasil struktural tidak
#' pernah dinyatakan memadai. Penilaian ini membantu membaca hasil, tetapi
#' tidak menggantikan pertimbangan teori.
#'
#' @param fit Hasil [estimate_pls()].
#' @param bootstrap Hasil [bootstrap_pls()] atau `NULL`.
#' @param prediction Hasil [predict_pls()] atau `NULL`.
#' @param level Tingkat kepercayaan untuk menilai ukuran sampel.
#' @return Daftar temuan berisi `status` (`"ok"`, `"warn"`, `"bad"`, atau
#'   `"info"`), `title`, `text`, `table` (tabel yang terkait), dan `stage`.
#' @examples
#' contoh <- example_survey(100)
#' interpret_pls(estimate_pls(contoh$data, contoh$model))[[1]]
#' @export
interpret_pls <- function(fit, bootstrap = NULL, prediction = NULL, level = 0.95) {
  solution <- judge_solution(fit)
  if (solution$status == "bad") return(in_stage("Perhitungan", list(solution)))

  measurement <- c(judge_loadings(fit), judge_reliability(fit), judge_htmt(fit, bootstrap),
                   judge_formative(fit, bootstrap), judge_single_items(fit))
  statuses <- vapply(measurement, function(f) f$status, "")
  sound <- !any(statuses == "bad")
  c(
    in_stage("Perhitungan", c(list(solution), judge_missing(fit), judge_draws(bootstrap))),
    in_stage("Model pengukuran", measurement),
    in_stage("Model struktural", c(
      if (!sound) {
        list(finding("bad", "Benahi pengukuran lebih dahulu", paste(
          "Ada masalah berat pada model pengukuran, jadi angka di tahap ini belum layak ditafsirkan."
        )))
      },
      judge_inner_vif(fit), judge_paths(fit, bootstrap, sound), judge_mediation(fit, bootstrap),
      judge_effect_sizes(fit), judge_attenuation(fit), judge_sample(fit, level), judge_prediction(fit, prediction)
    )),
    in_stage("Batas kesimpulan", list(finding("info", "Hubungan, bukan bukti sebab-akibat", paste(
      "Hasil ini menunjukkan apakah data sesuai dengan model Anda.",
      "Arah panah berasal dari teori dan rancangan penelitian, bukan dari perhitungan."
    ))))
  )
}

in_stage <- function(stage, findings) lapply(findings, function(f) c(f, list(stage = stage)))

number_id <- function(x, digits = 3) {
  x <- round(x, digits) + 0 # tambah nol mengubah -0 menjadi 0
  ifelse(is.na(x), "\u2013", formatC(x, format = "f", digits = digits, decimal.mark = ","))
}

# Jawaban singkat untuk setiap jalur. Bila pengukuran bermasalah berat,
# jawaban ditahan.
path_answers <- function(fit, bootstrap, findings) {
  blocked <- any(vapply(findings, function(f) f$status == "bad", NA))
  index <- fit$model$index
  estimate <- fit$paths[index$edges]
  verdict <- if (blocked) {
    rep("Tahan dulu", length(estimate))
  } else if (is.null(bootstrap)) {
    rep("Belum diuji", length(estimate))
  } else {
    ifelse(includes_zero(bootstrap$tables$paths), "Belum didukung data",
           ifelse(estimate > 0, "Didukung, arah positif", "Didukung, arah negatif"))
  }
  table <- data.frame(path = index$labels$paths, estimate = estimate, verdict = verdict)
  if (!is.null(bootstrap)) table <- cbind(table, bootstrap$tables$paths[c("lower", "upper")])
  table
}

# Contoh kalimat untuk laporan penelitian, hanya bila hasilnya layak dibaca.
example_sentences <- function(fit, bootstrap, answers) {
  if (is.null(bootstrap) || any(answers$verdict == "Tahan dulu")) return(character(0))
  names <- fit$model$constructs
  edges <- fit$model$index$edges
  numbers <- paste0(
    "(\u03b2 = ", number_id(answers$estimate), "; interval kepercayaan ", percent_id(bootstrap$level), " [",
    number_id(answers$lower), "; ", number_id(answers$upper), "]; f\u00b2 = ", number_id(fit$f2[edges]), ")"
  )
  relation <- c(
    "Belum didukung data" = " tidak ditemukan bukti yang cukup berhubungan dengan ",
    "Didukung, arah positif" = " berhubungan positif dengan ",
    "Didukung, arah negatif" = " berhubungan negatif dengan "
  )[answers$verdict]
  unname(paste0(names[edges[, 1]], relation, names[edges[, 2]], " ", numbers, "."))
}

percent_id <- function(x) paste0(number_id(100 * x, if (x * 100 == round(x * 100)) 0 else 1), "%")

judge_solution <- function(fit) {
  if (!fit$converged) {
    return(finding("bad", "Algoritma tidak konvergen", paste(
      "Hasil ini tidak boleh ditafsirkan. Periksa indikator yang hampir sama atau sampel yang terlalu kecil."
    )))
  }
  reasons <- inadmissible_reasons(fit)
  if (length(reasons)) {
    return(finding("bad", "Solusi tidak sah", paste0(
      "Hasil ini tidak boleh dilaporkan: ", paste(reasons, collapse = "; "),
      ". Pada PLSc hal ini sering terjadi bila dua konstruk hampir sama, reliabilitas rendah, atau sampel kecil. ",
      "Periksa butirnya, atau laporkan PLS-SEM baku dengan alasannya."
    )))
  }
  finding("ok", "Perhitungan selesai dan sah",
          paste0("Algoritma konvergen setelah ", fit$iterations, " iterasi."))
}

judge_missing <- function(fit) {
  share <- fit$sample$missing_share
  high <- share[share > MISSING_SHARE]
  if (!length(high)) return(list())
  list(finding("warn", "Banyak jawaban kosong", paste0(
    "Lebih dari ", percent_id(MISSING_SHARE), " jawaban kosong pada ", quote_list(names(high)),
    ". Penggantian dengan rerata mengecilkan ragam dan hubungan. Bandingkan dengan pilihan Buang responden."
  )))
}

judge_draws <- function(bootstrap) {
  dropped <- if (is.null(bootstrap)) 0 else bootstrap$failed + bootstrap$inadmissible
  if (!dropped) return(list())
  status <- if (dropped > BAD_DRAW_SHARE * bootstrap$samples) "warn" else "info"
  list(finding(status, "Sebagian sampel bootstrap dibuang", sprintf(paste(
    "%d dari %d sampel tidak konvergen atau menghasilkan solusi tidak sah.",
    "Makin banyak yang dibuang, makin tidak dapat dipercaya intervalnya."
  ), dropped, bootstrap$samples)))
}

judge_loadings <- function(fit) {
  model <- fit$model
  reflective <- model$mode == "reflective" & lengths(model$block) > 1
  rows <- unlist(model$block[reflective])
  if (!length(rows)) return(list())
  values <- parameter_groups(fit)$loadings[rows]
  reversed <- names(values)[values <= -LOADING_WEAK]
  weak <- names(values)[abs(values) < LOADING_WEAK]
  middle <- names(values)[values >= LOADING_WEAK & values < LOADING_GOOD]
  good <- number_id(LOADING_GOOD)
  low <- number_id(LOADING_WEAK, 2)
  found <- list()
  if (length(reversed)) {
    found <- list(finding("bad", "Ada butir yang tampaknya berarah terbalik", paste0(
      quote_list(reversed), " bermuatan negatif. Bila kalimat butirnya memang negatif, balik skornya di berkas data ",
      "(misalnya 1 menjadi 5), lalu muat ulang."
    ), "indicators"))
  }
  if (length(weak)) {
    found <- c(found, list(finding("bad", "Ada butir yang hampir tidak mengukur konstruknya", paste0(
      quote_list(weak), " bermuatan di bawah ", low, ". Periksa isi butir dan pengodeannya sebelum memutuskan membuangnya."
    ), "indicators")))
  }
  if (length(middle)) {
    found <- c(found, list(finding("warn", "Ada muatan indikator yang kurang kuat", paste0(
      quote_list(middle), " berada di antara ", low, " dan ", good,
      ". Hapus hanya bila AVE atau reliabilitas membaik dan makna konstruk tetap utuh."
    ), "indicators")))
  }
  if (length(found)) return(found)
  list(finding("ok", "Muatan indikator memadai", paste0("Semua muatan reflektif mencapai ", good, "."), "indicators"))
}

judge_reliability <- function(fit) {
  table <- fit$reliability
  if (!nrow(table)) return(list())
  good <- number_id(RELIABILITY_GOOD, 2)
  weakest <- pmin(table[, "rho_a"], table[, "rho_c"])
  poor <- rownames(table)[weakest < RELIABILITY_POOR]
  low <- rownames(table)[weakest >= RELIABILITY_POOR & weakest < RELIABILITY_GOOD]
  high <- rownames(table)[table[, "rho_c"] > RELIABILITY_REDUNDANT]
  poor_ave <- rownames(table)[table[, "ave"] < AVE_GOOD]
  found <- c(
    if (length(poor)) list(finding("bad", "Reliabilitas terlalu rendah", paste0(
      quote_list(poor), " punya rho_A atau rho_C di bawah ", number_id(RELIABILITY_POOR, 2),
      ": butirnya tidak konsisten satu sama lain."
    ), "reliability")),
    if (length(low)) list(finding("warn", "Reliabilitas rendah", paste0(
      quote_list(low), " berada di antara ", number_id(RELIABILITY_POOR, 2), " dan ", good,
      ". Tingkat ini hanya diterima pada penelitian penjajakan."
    ), "reliability")),
    if (length(high)) list(finding("warn", "Reliabilitas terlalu tinggi", paste0(
      quote_list(high), " di atas ", number_id(RELIABILITY_REDUNDANT, 2),
      ". Butirnya mungkin menanyakan hal yang sama dengan kata berbeda."
    ), "reliability")),
    if (length(poor_ave)) list(finding("warn", "Validitas konvergen belum cukup", paste0(
      quote_list(poor_ave), " punya AVE di bawah ", number_id(AVE_GOOD, 2),
      ": konstruk menjelaskan kurang dari separuh ragam butirnya."
    ), "reliability"))
  )
  if (length(found)) return(found)
  list(finding("ok", "Reliabilitas dan validitas konvergen memadai", paste0(
    "rho_A dan rho_C mencapai ", good, ", dan AVE mencapai ", number_id(AVE_GOOD, 2),
    " pada semua konstruk reflektif berbutir banyak."
  ), "reliability"))
}

judge_htmt <- function(fit, bootstrap) {
  values <- parameter_groups(fit)$htmt
  if (!length(values)) return(list())
  tested <- !is.null(bootstrap)
  upper <- if (tested) bootstrap$tables$htmt$upper else values
  severe <- values >= HTMT_LOOSE
  uncertain <- !severe & (values >= HTMT_STRICT | upper >= HTMT_LOOSE)
  strict <- number_id(HTMT_STRICT, 2)
  loose <- number_id(HTMT_LOOSE, 2)
  found <- c(
    if (any(severe)) list(finding("bad", "Ada konstruk yang sulit dibedakan", paste0(
      "HTMT ", loose, " atau lebih pada ", quote_list(names(values)[severe]),
      ". Responden mungkin menganggap keduanya hal yang sama."
    ), "htmt")),
    if (any(uncertain)) list(finding("warn", "Validitas diskriminan belum meyakinkan", paste0(
      quote_list(names(values)[uncertain]), " punya HTMT di antara ", strict, " dan ", loose,
      if (tested) paste0(", atau batas atas intervalnya melewati ", loose),
      ". Ini hanya wajar bila kedua konstruk memang mirip secara konsep."
    ), "htmt"))
  )
  if (length(found)) return(found)
  list(finding("ok", "Validitas diskriminan memadai", paste0(
    "Semua HTMT di bawah ", strict, if (tested) paste0(" dan batas atas intervalnya di bawah ", loose)
    else "; ketidakpastiannya belum diuji", "."
  ), "htmt"))
}

vif_status <- function(vif) ifelse(vif >= VIF_LIMIT, "bad", ifelse(vif >= VIF_IDEAL, "warn", "ok"))

judge_formative <- function(fit, bootstrap) {
  model <- fit$model
  formative <- which(model$mode == "formative")
  if (!length(formative)) return(list())
  position <- unlist(model$block[formative])
  items <- model$item[position]
  vif <- outer_vif(fit$r, model)[position]
  worst <- max(vif)
  status <- vif_status(worst)
  found <- list(if (status == "ok") {
    finding("ok", "Kolinearitas indikator formatif terkendali",
            paste0("Semua VIF di bawah ", VIF_IDEAL, "."), "indicators")
  } else {
    finding(status, "Indikator formatif saling tumpang tindih", paste0(
      quote_list(items[vif >= VIF_IDEAL]), " punya VIF ", VIF_IDEAL,
      " atau lebih, sehingga bobotnya dapat berubah tanda atau membesar secara semu."
    ), "indicators")
  })
  if (!is.null(bootstrap)) {
    unsure <- items[includes_zero(bootstrap$tables$weights[position, ])]
    if (length(unsure)) {
      found <- c(found, list(finding("warn", "Bobot formatif belum meyakinkan", paste0(
        "Interval bobot ", quote_list(unsure),
        " memuat nol. Jangan langsung dihapus: pertahankan bila muatannya 0,50 atau lebih, atau bila isinya penting."
      ), "indicators")))
    }
  }
  c(found, list(finding("info", "Konstruk formatif", paste(
    "Jangan menilai konstruk formatif dengan alfa, AVE, atau HTMT.",
    "Validitas konvergennya perlu diuji dengan analisis redundansi, yang belum tersedia di aplikasi ini."
  ))))
}

judge_single_items <- function(fit) {
  single <- names(which(lengths(fit$model$block) == 1))
  if (!length(single)) return(list())
  list(finding("info", "Konstruk satu indikator", paste0(
    quote_list(single), " hanya punya satu butir. Reliabilitas dan validitasnya tidak dapat diuji, dan muatan 1 bukan tanda mutu."
  )))
}

judge_inner_vif <- function(fit) {
  worst <- max(fit$vif, na.rm = TRUE)
  status <- vif_status(worst)
  if (status == "ok") {
    return(list(finding("ok", "Prediktor tidak kolinear", paste0("Semua VIF antarprediktor di bawah ", VIF_IDEAL, "."), "paths")))
  }
  list(finding(status, "Prediktor saling berkorelasi tinggi", paste0(
    "VIF tertinggi ", number_id(worst, 2), ". Koefisien jalur dapat berubah tanda atau membesar secara semu."
  ), "paths"))
}

includes_zero <- function(table) table$lower <= 0 & table$upper >= 0

# Keputusan memakai interval, bukan nilai p, karena interval persentil tidak
# menganggap sebaran koefisien normal.
judge_paths <- function(fit, bootstrap, sound) {
  if (is.null(bootstrap)) {
    return(list(finding("info", "Ketepatan belum diuji",
                        "Jalankan bootstrap untuk mengetahui apakah koefisien jalur berbeda dari nol.", "paths")))
  }
  table <- bootstrap$tables$paths
  uncertain <- includes_zero(table)
  interval <- paste0("Interval kepercayaan ", percent_id(bootstrap$level))
  c(
    if (any(!uncertain)) list(finding(if (sound) "ok" else "warn", "Jalur yang didukung data", paste0(
      interval, " tidak memuat nol: ", quote_list(table$parameter[!uncertain]), "."
    ), "paths")),
    if (any(uncertain)) list(finding("info", "Jalur yang belum didukung data", paste0(
      interval, " memuat nol: ", quote_list(table$parameter[uncertain]),
      ". Ini hasil yang sah untuk dilaporkan, dan bukan bukti bahwa hubungannya nol."
    ), "paths"))
  )
}

# Jenis mediasi menurut Zhao, Lynch, dan Chen (2010).
mediation_types <- function(fit, bootstrap) {
  model <- fit$model
  indirect <- bootstrap$tables$specific
  paths <- bootstrap$tables$paths
  vapply(seq_along(model$routes), function(k) {
    route <- model$routes[[k]]
    direct <- match(path_label(route[1], route[length(route)]), paths$parameter)
    if (includes_zero(indirect[k, ])) return("belum didukung data")
    if (is.na(direct)) return("didukung; jenisnya tidak dapat ditentukan tanpa jalur langsung")
    if (includes_zero(paths[direct, ])) return("hanya tidak langsung (penuh)")
    if (sign(paths$estimate[direct]) == sign(indirect$estimate[k])) "komplementer (sebagian)" else "kompetitif (sebagian)"
  }, "")
}

judge_mediation <- function(fit, bootstrap) {
  if (is.null(bootstrap) || !length(fit$model$routes)) return(list())
  types <- mediation_types(fit, bootstrap)
  labels <- fit$model$index$labels$specific
  supported <- types != "belum didukung data"
  text <- if (any(supported)) {
    paste0(paste0("\"", labels[supported], "\": ", types[supported], collapse = "; "), ".")
  } else {
    "Interval semua pengaruh tidak langsung memuat nol."
  }
  list(finding("info", if (any(supported)) "Mediasi yang didukung data" else "Mediasi belum didukung data", text, "indirect"))
}

f2_category <- function(f2) {
  cut(f2, c(-Inf, F2_SMALL, F2_MEDIUM, F2_LARGE, Inf), c("sangat kecil", "kecil", "sedang", "besar"), right = FALSE)
}

judge_effect_sizes <- function(fit) {
  f2 <- stats::setNames(fit$f2[fit$model$index$edges], fit$model$index$labels$paths)
  groups <- split(names(f2), f2_category(f2), drop = TRUE)
  text <- paste0(names(groups), ": ", vapply(groups, quote_list, ""), collapse = "; ")
  list(finding("info", "Besar pengaruh setiap jalur (f\u00b2)", paste0(
    "Menurut pedoman Cohen, ", text, ". Jalur yang didukung data belum tentu penting bila pengaruhnya kecil."
  ), "paths"))
}

# Galat ukur melemahkan koefisien PLS baku dan, bila prediktor berkorelasi,
# memindahkan pengaruh satu prediktor ke prediktor lain.
judge_attenuation <- function(fit) {
  several <- colSums(fit$model$inner) > 1
  if (fit$settings$consistent || !nrow(fit$reliability) || !any(several)) return(list())
  list(finding("info", "Bandingkan dengan PLSc", paste(
    "PLS-SEM baku tidak mengoreksi galat ukur. Bila prediktor saling berkorelasi, jalur yang sebenarnya nol dapat tampak didukung data.",
    "Bila konstruk Anda reflektif, hitung juga dengan PLS konsisten (PLSc) dan laporkan bila kesimpulannya berbeda."
  )))
}

# Metode akar kuadrat terbalik (Kock & Hadaya, 2018) untuk uji dua sisi.
judge_sample <- function(fit, level) {
  constant <- stats::qnorm(1 - (1 - level) / 2) + stats::qnorm(POWER)
  detectable <- constant / sqrt(fit$n)
  small <- sum(abs(fit$paths[fit$model$index$edges]) < detectable)
  list(finding("info", "Ukuran sampel", paste0(
    "Sebagai perkiraan kasar, ", fit$n, " responden memberi peluang ", percent_id(POWER),
    " untuk menemukan koefisien sebesar ", number_id(detectable), " atau lebih.",
    if (small) paste0(" Ada ", small, " jalur yang lebih kecil daripada itu, dan jalur sekecil itu mudah terlewat."),
    " Ukuran sampel sebaiknya ditentukan sebelum pengumpulan data."
  )))
}

# Aturan Shmueli dkk. (2019), dinilai per konstruk endogen.
judge_prediction <- function(fit, prediction) {
  if (is.null(prediction)) return(list())
  verdicts <- vapply(split(prediction, factor(prediction$construct, unique(prediction$construct))), function(rows) {
    if (all(rows$q2_predict <= 0)) return("tidak ada")
    better <- mean(rows$q2_predict > 0 & rows$rmse_pls < rows$rmse_lm)
    if (better == 1) "tinggi" else if (better >= 0.5) "sedang" else if (better > 0) "rendah" else "lebih lemah daripada regresi linear"
  }, "")
  list(finding(if (all(verdicts == "tidak ada")) "warn" else "info", "Daya prediksi (PLSpredict)", paste0(
    paste0("\"", names(verdicts), "\": ", verdicts, collapse = "; "),
    ". Penilaian memakai RMSE dan hanya menghitung indikator dengan Q\u00b2predict di atas nol."
  ), "prediction"))
}
