# Pemeriksaan pengaturan yang dipakai lebih dari satu metode.

# "none" berarti tidak ditampilkan; "data" memakai nilai terkecil dan terbesar
# yang muncul di data; "columns" memakai batas setiap indikator dari `scales`;
# selain itu batas skala jawaban kuesioner.
IPMA_SCALES <- c("none", "columns", "data", "1-4", "1-5", "1-6", "1-7", "1-10", "0-10")

check_ipma_scale <- function(scale, limits) {
  check_choice(scale, say("The IPMA scale", "Skala IPMA"), IPMA_SCALES)
  valid <- vapply(limits, function(x) is.numeric(x) && length(x) == 2 && all(is.finite(x)) && x[1] < x[2], NA)
  if (length(limits) && (is.null(names(limits)) || !all(valid))) {
    stop_user(say("Write `scales` as the lowest and highest answer of each indicator, for example list(q1 = c(1, 7)).",
                  "Tulis `scales` sebagai jawaban terendah dan tertinggi setiap indikator, misalnya list(q1 = c(1, 7))."))
  }
}

check_bootstrap <- function(samples, level, seed) {
  check_number(samples, say("The number of bootstrap samples", "Jumlah bootstrap sample"), 100, 10000, whole = TRUE)
  check_number(level, say("The confidence level", "Confidence level"), 0.5, 0.999)
  check_number(seed, say("The random seed", "Random seed"), 0, 1e9, whole = TRUE)
}
