# Selisih terbesar yang masih dianggap pembulatan iterasi, bukan beda hasil.
CROSSCHECK_TOLERANCE <- 1e-4
CSEM_TOLERANCE <- 1e-9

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
    return(crosscheck_result("unavailable", NA, say("Package cSEM is not installed, so the results were not cross-checked.",
                                                    "Package cSEM belum terpasang, jadi hasil belum di-cross-check.")))
  }
  reference <- tryCatch(estimate_csem(fit), error = function(e) e)
  if (inherits(reference, "error")) {
    return(crosscheck_result("unavailable", NA, paste(say("cSEM cannot estimate this model:", "cSEM tidak dapat menghitung model ini:"),
                                                      conditionMessage(reference))))
  }
  difference <- max(vapply(names(reference), function(name) {
    if (!identical(is.na(as.vector(reference[[name]])), is.na(as.vector(fit[[name]])))) return(Inf)
    max(abs(reference[[name]] - fit[[name]]), 0, na.rm = TRUE)
  }, 0))
  if (is.finite(difference) && difference < CROSSCHECK_TOLERANCE) {
    crosscheck_result("match", difference, paste(
      say("Weights, loadings, paths, R\u00b2, and f\u00b2 match package cSEM", "Weight, loading, path, R\u00b2, dan f\u00b2 sama dengan package cSEM"),
      as.character(utils::packageVersion("cSEM"))
    ))
  } else {
    crosscheck_result("mismatch", difference,
                      say("The results differ from cSEM. Do not report them before finding out why.",
                          "Hasil berbeda dari cSEM. Jangan dilaporkan sebelum diperiksa."))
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
  data <- as.data.frame(impute_mean(fit$raw))
  names(data) <- syntax$iv
  scheme <- c(path = "path", factor = "factorial", centroid = "centroid")[[fit$settings$scheme]]
  reference <- suppressWarnings(cSEM::csem(
    data, syntax$text, .PLS_weight_scheme_inner = scheme,
    .disattenuate = fit$settings$consistent, .iter_max = DEFAULT_MAX_ITERATIONS,
    .tolerance = CSEM_TOLERANCE
  ))
  result <- reference$Estimates
  weights <- t(result$Weight_estimates[syntax$lv, syntax$iv, drop = FALSE])
  loadings <- t(result$Loading_estimates[syntax$lv, syntax$iv, drop = FALSE])
  # cSEM menyusun jalur dengan baris = tujuan.
  paths <- t(result$Path_estimates[syntax$lv, syntax$lv, drop = FALSE])
  endogenous <- match(names(fit$r2), fit$model$constructs)
  f2 <- fit$f2
  csem_f2 <- cSEM::assess(reference, "f2")$F2
  for (target in endogenous) {
    source <- which(fit$model$inner[, target] > 0)
    f2[source, target] <- csem_f2[syntax$lv[target], syntax$lv[source]]
  }
  flip <- ifelse(colSums(weights * fit$weights) < 0, -1, 1)
  list(weights = scale_columns(weights, flip),
       loadings = scale_columns(loadings * fit$model$outer, flip),
       paths = paths * tcrossprod(flip), r2 = result$R2[syntax$lv[endogenous]], f2 = f2)
}
