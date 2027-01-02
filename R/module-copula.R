# Modul Gaussian copula (F-22): apakah sebuah jalur mungkin terganggu endogenitas.

copula_rows <- function(result) {
  plan <- result$fit$model$copula
  tested <- plan[plan$reason == "", ]
  if (!nrow(tested)) return(data.frame())
  corrected <- parameter_table(result, "corrected")
  term <- parameter_table(result, "copula")
  paths <- parameter_groups(result$fit)$paths
  rows <- data.frame(parameter = corrected$parameter, original = unname(paths[corrected$parameter]), corrected = corrected$estimate)
  if (!is.null(corrected$lower)) rows <- cbind(rows, lower = corrected$lower, upper = corrected$upper)
  rows$term <- term$estimate
  if (!is.null(term$lower)) rows <- cbind(rows, term_lower = term$lower, term_upper = term$upper, p = term$p)
  rows$power <- ifelse(tested$strong, say("Enough", "Cukup"), say("Low", "Rendah"))
  rows
}

copula_tables <- function() {
  list(copula = list(
    title = say("Gaussian copula (endogeneity)", "Gaussian copula (endogenitas)"),
    note = say(
      paste(
        "Each predictor is tested on its own. A copula term that differs from zero is a warning, not proof: a cause outside the model can produce it,",
        "but so can measurement error and answers piled up at the end of the scale, both common in surveys. Compare the two coefficients and report both.",
        "Power tells whether your data are non-normal and large enough to notice endogeneity."
      ),
      paste(
        "Setiap prediktor diperiksa sendiri-sendiri. Suku copula yang berbeda dari nol adalah peringatan, bukan bukti: penyebab di luar model dapat",
        "menimbulkannya, tetapi kesalahan pengukuran dan jawaban yang menumpuk di ujung skala juga bisa, dan keduanya lazim di survei. Bandingkan kedua",
        "koefisien dan laporkan keduanya. Power menunjukkan apakah data Anda cukup tidak normal dan cukup banyak untuk menangkap endogenitas."
      )
    ),
    columns = list(
      parameter = column(say("Path", "Jalur"), "text"), original = column(say("Coefficient", "Koefisien")),
      corrected = column(say("Corrected coefficient", "Koefisien terkoreksi")),
      lower = column(say("Lower bound", "Batas bawah")), upper = column(say("Upper bound", "Batas atas")),
      term = column(say("Copula term", "Suku copula")), term_lower = column(say("Copula lower bound", "Batas bawah copula")),
      term_upper = column(say("Copula upper bound", "Batas atas copula")), p = column("p value", "p"), power = column("Power", "text")
    )
  ))
}

copula_skipped <- function(plan) {
  texts <- c(
    normal = say("the scores of %s are close to normal, so the predictor and a cause outside the model cannot be told apart",
                 "skor %s mendekati normal, sehingga pengaruh prediktor tidak dapat dipisahkan dari penyebab di luar model"),
    discrete = say("%s has too few different scores, for example because it is measured with one question",
                   "%s terlalu sedikit variasi skornya, misalnya karena diukur dengan satu pertanyaan"),
    interaction = say("the equation contains an interaction (%s)", "persamaannya memuat interaksi (%s)")
  )
  present <- names(texts)[names(texts) %in% plan$reason]
  if (!length(present)) return(NULL)
  paste0(say("Not tested: ", "Tidak diperiksa: "), paste(vapply(present, function(why) {
    sprintf(texts[[why]], quote_list(unique(plan$from[plan$reason == why])))
  }, ""), collapse = "; "), ".")
}

judge_copula <- function(result) {
  if (!isTRUE(result$copula)) return(list())
  title <- say("Endogeneity (Gaussian copula)", "Endogenitas (Gaussian copula)")
  plan <- result$fit$model$copula
  if (is.null(plan)) {
    return(list(finding("info", title, say("The Gaussian copula needs construct scores, which PLSc does not provide. Choose PLS-SEM.",
                                           "Gaussian copula memerlukan skor konstruk yang tidak tersedia pada PLSc. Pilih PLS-SEM."))))
  }
  skipped <- copula_skipped(plan)
  rows <- copula_rows(result)
  if (!nrow(rows)) return(list(finding("info", title, skipped)))
  if (is.null(rows[["p"]])) {
    advice <- say("Run bootstrapping to judge the copula terms.", "Jalankan bootstrapping untuk menilai suku copula.")
    return(list(finding("info", title, paste(c(advice, skipped), collapse = " "), "copula")))
  }
  found <- rows$term_lower > 0 | rows$term_upper < 0
  weak <- !plan$strong[plan$reason == ""]
  text <- c(
    if (any(found)) {
      say(
        paste(
          "Possible endogeneity in %s. A cause outside the model may drive both constructs, but measurement error and answers piled up at the end of the",
          "scale give the same signal. Report both coefficients, and look for a missing control variable."
        ),
        paste(
          "Ada kemungkinan endogenitas pada %s. Mungkin ada penyebab di luar model yang memengaruhi kedua konstruk, tetapi kesalahan pengukuran dan jawaban",
          "yang menumpuk di ujung skala memberi tanda yang sama. Laporkan kedua koefisiennya, dan cari variabel kontrol yang belum masuk."
        ),
        paste0(rows$parameter[found], " (", number_text(rows$original[found]), say(" becomes ", " menjadi "), number_text(rows$corrected[found]), ")", collapse = ", ")
      )
    },
    if (any(!found & !weak)) {
      say("No sign of endogeneity in %s.", "Tidak ada tanda endogenitas pada %s.", paste(rows$parameter[!found & !weak], collapse = ", "))
    },
    if (any(!found & weak)) {
      say("Not conclusive for %s: the sample is too small or the scores are too close to normal to detect it. This is not evidence that endogeneity is absent.",
          paste(
            "Belum dapat disimpulkan untuk %s: sampelnya terlalu kecil atau skornya kurang menyimpang dari normal untuk menangkapnya. Ini bukan bukti",
            "bahwa endogenitas tidak ada."
          ),
          paste(rows$parameter[!found & weak], collapse = ", "))
    },
    skipped
  )
  list(finding(if (any(found)) "warn" else "info", title, paste(text, collapse = " "), "copula"))
}

copula_statuses <- function(result) {
  if (is.null(result$fit$model$copula) || is.null(result$bootstrap)) return(list())
  rows <- copula_rows(result)
  if (!nrow(rows)) return(list())
  list(copula = list(term = ifelse(rows$term_lower > 0 | rows$term_upper < 0, "warn", "")))
}

copula_module <- function() {
  module("copula", "structural", tables = copula_tables, statuses = copula_statuses, findings = judge_copula, needs = c("scores", "refit"),
         data = function(result) list(copula = if (any(result$fit$model$copula$reason == "")) copula_rows(result)))
}
