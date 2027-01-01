#' Menilai hasil dalam bahasa sehari-hari
#'
#' Penilaian mengikuti urutan baku: sah tidaknya solusi, model pengukuran,
#' lalu model struktural. Bila pengukuran bermasalah, hasil struktural tidak
#' pernah dinyatakan memadai. Penilaian ini membantu membaca hasil, tetapi
#' tidak menggantikan pertimbangan teori. Bahasanya mengikuti [set_language()].
#'
#' @param fit Hasil [estimate_pls()].
#' @param bootstrap Hasil [bootstrap_pls()] atau `NULL`.
#' @param prediction Hasil [predict_pls()] atau `NULL`.
#' @param level Tingkat kepercayaan untuk menilai ukuran sampel.
#' @param extras Hasil analisis tambahan: `groups` dari [compare_groups()] dan `ipma`.
#' @return Daftar temuan berisi `status` (`"ok"`, `"warn"`, `"bad"`, atau
#'   `"info"`), `title`, `text`, `table` (tabel yang terkait), dan `stage`
#'   (`"solution"`, `"measurement"`, `"structural"`, `"models"`, `"groups"`, atau `"limits"`).
#' @examples
#' contoh <- example_survey(100)
#' interpret_pls(estimate_pls(contoh$data, contoh$model))[[1]]
#' @export
interpret_pls <- function(fit, bootstrap = NULL, prediction = NULL, level = 0.95, extras = list()) {
  solution <- judge_solution(fit)
  result <- c(list(fit = fit, bootstrap = bootstrap, prediction = prediction, level = level, sound = FALSE), extras)
  # Jalur kelompok dinilai dari pengukuran kelompoknya sendiri: model gabungan
  # bisa tampak buruk justru karena kedua kelompok berlawanan arah.
  if (!is.null(result$groups$fits)) {
    result$groups$sound <- mapply(function(fit, k) is_usable(fit) && is_sound(fit, result$groups$bootstraps[[k]]), result$groups$fits, seq_along(result$groups$fits))
  }
  modules <- modules_for(fit)
  of_stage <- function(stage) {
    unlist(lapply(Filter(function(m) m$stage == stage, modules), function(m) m$findings(result)), recursive = FALSE)
  }
  # Data gabungan bisa tidak punya solusi yang layak walau setiap kelompok punya.
  if (solution$status == "bad") return(c(in_stage("solution", list(solution)), in_stage("groups", of_stage("groups"))))

  measured <- is_measured(result)
  result$sound <- is_sound(fit, bootstrap)
  blocker <- if (!measured) {
    list(finding("bad", say("Fix the measurement model first", "Perbaiki model pengukuran lebih dahulu"), say(
      "The measurement model has serious problems, so the numbers in this stage should not be interpreted yet.",
      "Ada masalah berat pada model pengukuran, jadi angka di tahap ini belum layak ditafsirkan."
    )))
  }
  c(
    in_stage("solution", of_stage("solution")), in_stage("measurement", of_stage("measurement")),
    in_stage("structural", c(blocker, of_stage("structural"))),
    in_stage("models", of_stage("models")), in_stage("groups", of_stage("groups")),
    in_stage("limits", list(finding("info", say("Association, not proof of causation", "Hubungan, bukan bukti sebab-akibat"), say(
      "These results show whether the data fit your model. The direction of the paths comes from theory and study design, not from the computation.",
      "Hasil ini menunjukkan apakah data sesuai dengan model Anda. Arah jalur berasal dari teori dan desain penelitian, bukan dari perhitungan."
    ))))
  )
}

is_measured <- function(result) !any(vapply(measurement_module()$findings(result), function(f) f$status == "bad", NA))

# Jalur, moderasi, mediasi, dan IPMA hanya ditafsirkan bila pengukuran dan
# prediktornya layak.
is_sound <- function(fit, bootstrap) {
  result <- list(fit = fit, bootstrap = bootstrap)
  is_measured(result) && !any(structural_module()$statuses(result)$paths$vif == "bad")
}

in_stage <- function(stage, findings) lapply(findings, function(f) c(f, list(stage = stage)))
