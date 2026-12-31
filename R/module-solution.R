# Modul solusi: apakah hasil hitungan sah dan stabil.

judge_solution <- function(fit) {
  if (!fit$converged) {
    return(finding("bad", say("The algorithm did not converge", "Algoritma tidak konvergen"), say(
      "Do not interpret these results. Look for nearly identical indicators or a sample that is too small.",
      "Hasil ini tidak boleh ditafsirkan. Periksa indikator yang hampir sama atau sampel yang terlalu kecil."
    )))
  }
  reasons <- inadmissible_reasons(fit)
  if (length(reasons)) {
    return(finding("bad", say("The solution is inadmissible", "Solusi tidak layak (inadmissible)"), say(
      paste("Do not report these results: %s. With PLSc this often happens when two constructs are nearly the same, reliability is low,",
            "or the sample is small. Check the indicators, or report standard PLS-SEM and explain why."),
      paste("Hasil ini tidak boleh dilaporkan: %s. Pada PLSc hal ini sering terjadi bila dua konstruk hampir sama, reliabilitas rendah,",
            "atau sampel kecil. Periksa indikatornya, atau laporkan PLS-SEM standar dengan alasannya."),
      paste(reasons, collapse = "; ")
    )))
  }
  finding("ok", say("The solution is admissible", "Solusi layak (admissible)"), say(
    "The algorithm converged after %d iterations and every estimate is within its possible range.",
    "Algoritma konvergen setelah %d iterasi dan semua estimasi berada dalam rentang yang mungkin.", as.integer(fit$iterations)
  ))
}

judge_missing <- function(fit) {
  sample <- fit$sample
  if (fit$settings$missing == "casewise") {
    lost <- sample$n_total - sample$n_used
    if (lost <= MISSING_SHARE * sample$n_total) return(list())
    return(list(finding("warn", say("Many respondents were removed", "Banyak responden terbuang"), say(
      "Casewise deletion removed %d of %d respondents. If they differ from the others, the results are biased. Compare with mean replacement.",
      "Casewise deletion membuang %d dari %d responden. Bila mereka berbeda dari yang lain, hasilnya bias. Bandingkan dengan mean replacement.",
      lost, sample$n_total
    ))))
  }
  share <- fit$sample$missing_share
  high <- share[share > MISSING_SHARE]
  if (!length(high)) return(list())
  list(finding("warn", say("Many missing values", "Banyak missing value"), say(
    "More than %s of the answers are missing for %s. Mean replacement shrinks variances and relationships. Compare with casewise deletion.",
    "Lebih dari %s jawaban kosong pada %s. Mean replacement mengecilkan varians dan hubungan. Bandingkan dengan casewise deletion.",
    percent_text(MISSING_SHARE), quote_list(names(high))
  )))
}

judge_draws <- function(bootstrap) {
  dropped <- if (is.null(bootstrap)) 0 else bootstrap$failed + bootstrap$inadmissible
  improper <- bootstrap$improper %||% 0
  status_of_share <- function(count) if (count > BAD_DRAW_SHARE * bootstrap$samples) "warn" else "info"
  c(
    if (dropped) list(finding(status_of_share(dropped), say("Some bootstrap samples were dropped", "Sebagian bootstrap sample dibuang"), say(
      "%d of %d samples did not converge or were inadmissible. The more are dropped, the less you can trust the intervals.",
      "%d dari %d sampel tidak konvergen atau tidak layak (inadmissible). Makin banyak yang dibuang, makin tidak dapat dipercaya intervalnya.",
      as.integer(dropped), as.integer(bootstrap$samples)
    ))),
    if (improper) list(finding(status_of_share(improper), say("Some bootstrap samples are improper", "Sebagian bootstrap sample janggal (improper)"), say(
      "In %d of %d samples a loading or rho_A exceeds 1. They are kept, because dropping them would make the intervals too narrow.",
      "Pada %d dari %d sampel ada loading atau rho_A di atas 1. Sampel itu tetap dipakai, karena membuangnya membuat interval terlalu sempit.",
      as.integer(improper), as.integer(bootstrap$samples)
    )))
  )
}

judge_flips <- function(bootstrap) {
  flips <- bootstrap$flips[bootstrap$flips > FLIP_SHARE]
  if (!length(flips)) return(list())
  list(finding("warn", say("The direction of some constructs is unstable", "Arah sebagian konstruk tidak stabil"), say(
    paste("The scores of %s change direction in more than %s of the bootstrap samples, which widens the intervals of their paths.",
          "Their indicators may run in opposite directions or have little to do with the rest of the model."),
    paste("Skor %s berbalik arah pada lebih dari %s bootstrap sample, sehingga interval jalurnya melebar.",
          "Indikatornya mungkin berlawanan arah atau hampir tidak berkaitan dengan bagian lain dari model."),
    quote_list(names(flips)), percent_text(FLIP_SHARE)
  ), "paths"))
}

# Dipakai analysis_result() bila bootstrap diminta tetapi tidak dapat diringkas.
failed_bootstrap <- function() {
  finding("bad", say("Confidence intervals are not available", "Confidence interval tidak tersedia"), say(
    "More than half of the bootstrap samples gave no admissible solution, so this model is too unstable for your sample. Simplify it or collect more data.",
    paste("Lebih dari separuh bootstrap sample tidak menghasilkan solusi yang layak (admissible), jadi model ini terlalu tidak stabil",
          "untuk sampel Anda. Sederhanakan model atau tambah data.")
  ))
}

solution_module <- function() {
  module("solution", findings = function(result) {
    c(list(judge_solution(result$fit)), judge_missing(result$fit), judge_draws(result$bootstrap), judge_flips(result$bootstrap))
  })
}
