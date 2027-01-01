# Selisih terbesar yang masih dianggap pembulatan iterasi, bukan beda hasil.
CROSSCHECK_TOLERANCE <- 1e-4
CSEM_TOLERANCE <- 1e-9
# Untuk istilah interaksi cSEM memakai momen yang pembaginya berbeda, sehingga
# koefisiennya berselisih sekitar 0,3/n dari regresi atas skor (F-09).
INTERACTION_TOLERANCE <- 2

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
  if (!is.null(fit$model$lower)) {
    return(crosscheck_result("unavailable", NA, say("Higher-order constructs are not cross-checked with cSEM, which uses a different two-stage procedure.",
                                                    "Higher-order construct tidak di-cross-check dengan cSEM, karena prosedur dua tahapnya berbeda.")))
  }
  reference <- tryCatch(estimate_csem(fit), error = function(e) e)
  if (inherits(reference, "error")) {
    return(crosscheck_result("unavailable", NA, paste(say("cSEM cannot estimate this model:", "cSEM tidak dapat menghitung model ini:"),
                                                      conditionMessage(reference))))
  }
  difference <- vapply(names(reference), function(name) {
    if (!identical(is.na(as.vector(reference[[name]])), is.na(as.vector(fit[[name]])))) return(Inf)
    max(abs(reference[[name]] - fit[[name]]), 0, na.rm = TRUE)
  }, 0)
  difference <- max(difference)
  matches <- is.finite(difference) && all(vapply(names(reference), function(name) {
    all(abs(reference[[name]] - fit[[name]]) < crosscheck_tolerance(fit, name), na.rm = TRUE)
  }, NA))
  if (matches) {
    crosscheck_result("match", difference, paste(
      if (is.null(reference$f2)) {
        say("Weights, loadings, paths, and R\u00b2 (f\u00b2 not compared) match package cSEM",
            "Weight, loading, path, dan R\u00b2 (f\u00b2 tidak dibandingkan) sama dengan package cSEM")
      } else {
        say("Weights, loadings, paths, R\u00b2, and f\u00b2 match package cSEM", "Weight, loading, path, R\u00b2, dan f\u00b2 sama dengan package cSEM")
      },
      as.character(utils::packageVersion("cSEM"))
    ))
  } else {
    crosscheck_result("mismatch", difference,
                      say("The results differ from cSEM. Do not report them before finding out why.",
                          "Hasil berbeda dari cSEM. Jangan dilaporkan sebelum diperiksa."))
  }
}

# Interaksi hanya mengubah regresi struktural konstruk tujuannya; weight,
# loading, dan persamaan lain tetap diperiksa ketat.
crosscheck_tolerance <- function(fit, name) {
  loose <- INTERACTION_TOLERANCE / fit$n
  affected <- unique(fit$model$interactions$target)
  extra <- switch(name,
    paths = rep(loose * colnames(fit$paths) %in% affected, each = nrow(fit$paths)),
    r2 = loose * names(fit$r2) %in% affected,
    0
  )
  CROSSCHECK_TOLERANCE + extra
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
  terms <- if (!is.null(model$interactions)) unique_terms(model$interactions)
  position <- function(names) match(names, model$constructs)
  products <- if (is.null(terms)) {
    character(0)
  } else {
    paste0(lv[position(terms$predictor)], ".", lv[position(terms$moderator)], ifelse(is_three_way(terms), paste0(".", lv[position(terms$second)]), ""))
  }
  node <- c(lv, products)
  structural <- vapply(which(colSums(model$structure) > 0), function(j) {
    paste(node[j], "~", paste(node[model$structure[, j] > 0], collapse = " + "))
  }, "")
  list(text = paste(c(measurement, structural), collapse = "\n"), lv = lv, iv = iv, node = node)
}

# cSEM belum menghitung f2 untuk model dengan istilah interaksi; NULL berarti
# tidak dibandingkan.
csem_effect_sizes <- function(fit, reference, syntax) {
  if (!is.null(fit$model$interactions)) return(NULL)
  f2 <- fit$f2
  values <- cSEM::assess(reference, "f2")$F2
  for (target in match(names(fit$r2), fit$model$constructs)) {
    source <- which(fit$model$inner[, target] > 0)
    f2[source, target] <- values[syntax$lv[target], syntax$lv[source]]
  }
  f2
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
  paths <- fit$paths * 0
  known <- intersect(syntax$node, colnames(result$Path_estimates))
  paths[match(known, syntax$node), seq_along(syntax$lv)] <- t(result$Path_estimates[syntax$lv, known, drop = FALSE])
  endogenous <- match(names(fit$r2), fit$model$constructs)
  f2 <- csem_effect_sizes(fit, reference, syntax)
  flip <- ifelse(colSums(weights * fit$weights) < 0, -1, 1)
  terms <- if (!is.null(fit$model$interactions)) unique_terms(fit$model$interactions)
  sign_of <- function(names) flip[match(names, fit$model$constructs)]
  node_flip <- c(flip, if (!is.null(terms)) sign_of(terms$predictor) * sign_of(terms$moderator) * ifelse(is_three_way(terms), sign_of(terms$second), 1))
  estimates <- list(weights = scale_columns(weights, flip), loadings = scale_columns(loadings * fit$model$outer, flip),
                    paths = paths * tcrossprod(node_flip), r2 = result$R2[syntax$lv[endogenous]])
  if (!is.null(f2)) estimates$f2 <- f2
  estimates
}
