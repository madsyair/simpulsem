# Selisih terbesar yang masih dianggap pembulatan iterasi, bukan beda hasil.
CROSSCHECK_TOLERANCE <- 1e-4

#' Memeriksa hasil dengan paket cSEM
#'
#' Model yang sama dihitung ulang oleh paket cSEM, yang ditulis tim lain.
#' Bila selisihnya melampaui `r CROSSCHECK_TOLERANCE`, hasil tidak boleh
#' dilaporkan sebelum penyebabnya diketahui.
#'
#' @param fit Hasil [estimate_pls()].
#' @return `list` berisi `status` (`"match"`, `"mismatch"`, atau
#'   `"unavailable"`), `max_difference`, dan `message`.
#' @references Rademaker, M. E., & Schuberth, F. *cSEM: Composite-Based
#'   Structural Equation Modeling*. Paket R.
#' @examples
#' contoh <- example_survey(100)
#' crosscheck_csem(estimate_pls(contoh$data, contoh$model))$status
#' @export
crosscheck_csem <- function(fit) {
  if (!requireNamespace("cSEM", quietly = TRUE)) {
    return(crosscheck_result("unavailable", NA, "Paket cSEM belum terpasang, jadi hasil belum diperiksa silang."))
  }
  reference <- tryCatch(estimate_csem(fit), error = function(e) e)
  if (inherits(reference, "error")) {
    return(crosscheck_result("unavailable", NA, paste("cSEM tidak dapat menghitung model ini:",
                                                      conditionMessage(reference))))
  }
  difference <- max(
    abs(reference$weights - fit$weights),
    abs(reference$paths - fit$paths),
    abs(reference$loadings - fit$loadings)
  )
  if (is.finite(difference) && difference < CROSSCHECK_TOLERANCE) {
    crosscheck_result("match", difference, paste(
      "Bobot, muatan, dan koefisien jalur sama dengan hasil paket cSEM",
      as.character(utils::packageVersion("cSEM"))
    ))
  } else {
    crosscheck_result("mismatch", difference,
                      "Hasil berbeda dari paket cSEM. Jangan dilaporkan sebelum diperiksa.")
  }
}

crosscheck_result <- function(status, difference, message) {
  list(status = status, max_difference = difference, message = message)
}

# Nama konstruk dan indikator diganti dengan nama sederhana karena sintaks
# cSEM tidak menerima spasi atau tanda baca.
csem_syntax <- function(model) {
  lv <- paste0("lv", seq_along(model$constructs))
  iv <- paste0("iv", seq_along(model$item))
  operator <- ifelse(model$mode == "reflective", "=~", "<~")
  measurement <- vapply(seq_along(lv), function(j) {
    paste(lv[j], operator[j], paste(iv[model$block[[j]]], collapse = " + "))
  }, "")
  structural <- vapply(which(colSums(model$inner) > 0), function(j) {
    paste(lv[j], "~", paste(lv[model$inner[, j] > 0], collapse = " + "))
  }, "")
  list(text = paste(c(measurement, structural), collapse = "\n"), lv = lv, iv = iv)
}

estimate_csem <- function(fit) {
  syntax <- csem_syntax(fit$model)
  data <- as.data.frame(fit$z)
  names(data) <- syntax$iv
  scheme <- c(path = "path", factor = "factorial", centroid = "centroid")[[fit$settings$scheme]]
  result <- suppressWarnings(cSEM::csem(
    data, syntax$text, .PLS_weight_scheme_inner = scheme,
    .disattenuate = fit$settings$consistent, .iter_max = DEFAULT_MAX_ITERATIONS,
    .tolerance = DEFAULT_TOLERANCE
  ))$Estimates
  weights <- t(result$Weight_estimates[syntax$lv, syntax$iv, drop = FALSE])
  loadings <- t(result$Loading_estimates[syntax$lv, syntax$iv, drop = FALSE])
  # cSEM menyusun jalur dengan baris = tujuan.
  paths <- t(result$Path_estimates[syntax$lv, syntax$lv, drop = FALSE])
  flip <- ifelse(colSums(weights * fit$weights) < 0, -1, 1)
  list(weights = scale_columns(weights, flip),
       loadings = scale_columns(loadings * fit$model$outer, flip),
       paths = paths * tcrossprod(flip))
}
