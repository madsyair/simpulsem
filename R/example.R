#' Data contoh simulasi
#'
#' Data buatan untuk belajar dan menguji pemasangan; bukan data penelitian.
#' Koefisien populasi: Quality ke Satisfaction 0,5; Image ke Satisfaction 0,3;
#' Satisfaction ke Loyalty 0,6. Muatan faktor semuanya 0,8. PLS baku memberi
#' koefisien lebih kecil karena galat ukur; PLSc mendekati nilai populasi.
#'
#' @param n Banyaknya responden.
#' @param seed Benih acak.
#' @return `list` berisi `data` dan `model`.
#' @examples
#' str(example_survey(50)$data)
#' @export
example_survey <- function(n = 250, seed = 2027) {
  with_seed(seed, {
    quality <- stats::rnorm(n)
    image <- 0.4 * quality + sqrt(1 - 0.4^2) * stats::rnorm(n)
    explained <- 0.5^2 + 0.3^2 + 2 * 0.5 * 0.3 * 0.4
    satisfaction <- 0.5 * quality + 0.3 * image + sqrt(1 - explained) * stats::rnorm(n)
    loyalty <- 0.6 * satisfaction + sqrt(1 - 0.6^2) * stats::rnorm(n)
    scores <- list(QUA = quality, IMA = image, SAT = satisfaction, LOY = loyalty)
    items <- lapply(names(scores), function(prefix) {
      block <- replicate(3, likert(0.8 * scores[[prefix]] + 0.6 * stats::rnorm(n)))
      colnames(block) <- paste0(prefix, 1:3)
      block
    })
    data <- as.data.frame(do.call(cbind, items))
  })
  construct <- function(name, prefix) {
    list(name = name, mode = "reflective", indicators = paste0(prefix, 1:3))
  }
  model <- pls_model(
    list(construct("Quality", "QUA"), construct("Image", "IMA"),
         construct("Satisfaction", "SAT"), construct("Loyalty", "LOY")),
    list(c("Quality", "Satisfaction"), c("Image", "Satisfaction"), c("Satisfaction", "Loyalty"))
  )
  list(data = data, model = model)
}

# Mengubah skor kontinu menjadi jawaban Likert 1-7.
likert <- function(x) pmin(7, pmax(1, round(4 + 1.3 * x)))

# Menjalankan kode dengan benih tetap tanpa mengubah keadaan acak pengguna.
# Pembangkit dikunci supaya hasil sama di semua versi R dan di WebAssembly.
with_seed <- function(seed, code, kind = "Mersenne-Twister") {
  old_kind <- RNGkind()
  old_seed <- get0(".Random.seed", globalenv(), inherits = FALSE)
  on.exit({
    do.call(RNGkind, as.list(old_kind))
    if (is.null(old_seed)) rm(".Random.seed", envir = globalenv()) else assign(".Random.seed", old_seed, globalenv()) # nolint: object_name_linter.
  })
  set.seed(seed, kind, "Inversion", "Rejection")
  force(code)
}
