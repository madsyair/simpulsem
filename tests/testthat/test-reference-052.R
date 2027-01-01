# F-25 sampai F-29: engine dibandingkan dengan implementasi pembanding yang
# ditulis terpisah dari algoritmanya, tanpa melihat kode engine.
reference_052 <- function() {
  files <- test_path("../reference", c("referensi.R", "referensi-052.R"))
  skip_if_not(all(file.exists(files)), "implementasi pembanding tidak ikut dalam paket")
  other <- new.env()
  for (file in files) source(file, local = other)
  other
}
same_numbers <- function(x, y, tolerance = 1e-6) {
  expect_gt(length(x), 0)
  expect_length(y, length(x))
  expect_lt(max(abs(unname(x) - unname(y))), tolerance)
}

# Data X, W, Z, M, Y dengan tiga indikator setiap konstruk.
chain_data <- function(n = 300, seed = 5) {
  withr::with_seed(seed, {
    x <- stats::rnorm(n)
    w <- 0.3 * x + stats::rnorm(n)
    z <- 0.2 * x + stats::rnorm(n)
    m <- 0.4 * x + 0.3 * w + 0.4 * z + 0.2 * x * w + 0.15 * x * w * z + stats::rnorm(n)
    y <- 0.5 * m + 0.1 * x + stats::rnorm(n)
    data <- as.data.frame(cbind(x, w, z, m, y)[, rep(1:5, each = 3)] + stats::rnorm(15 * n, sd = 0.5))
  })
  stats::setNames(data, paste0(rep(c("x", "w", "z", "m", "y"), each = 3), 1:3))
}
chain_blocks <- function(names) stats::setNames(lapply(tolower(names), paste0, 1:3), names)
chain_model <- function(names, paths, interactions) {
  blocks <- chain_blocks(names)
  pls_model(lapply(names, function(name) construct(name, blocks[[name]])), paths, interactions)
}

test_that("F-25, F-26: index, conditional effect, dan BIC sama dengan pembanding", {
  other <- reference_052()
  fit <- estimate_pls(chain_data(), chain_model(c("X", "W", "M", "Y"), list(c("X", "M"), c("W", "M"), c("M", "Y"), c("X", "Y")), list(c("X", "W", "M"))))
  legs <- list(c("1" = fit$paths[["X", "M"]], W = fit$paths[["X \u00d7 W", "M"]]), c("1" = fit$paths[["M", "Y"]]))
  reference <- other$ref_index_modmed(legs)
  same_numbers(moderated_indexes(fit), reference$index[["W"]], 1e-12)
  same_numbers(conditional_effects(fit), reference$omega, 1e-12)
  same_numbers(bic_values(fit)[["M"]], other$ref_bic(fit$r2[["M"]], fit$n, 3), 1e-9)
  same_numbers(bic_values(fit)[["Y"]], other$ref_bic(fit$r2[["Y"]], fit$n, 2), 1e-9)
  same_numbers(akaike_weights(c(-10, -12, -11.5)), other$ref_bobot_bic(c(-10, -12, -11.5))$bobot, 1e-12)
})

test_that("F-28: interaksi tiga arah sama dengan pembanding", {
  other <- reference_052()
  terms <- list(c("X", "W", "M"), c("X", "Z", "M"), c("W", "Z", "M"), c("X", "W", "M", "Z"))
  fit <- estimate_pls(chain_data(), chain_model(c("X", "W", "Z", "M"), lapply(c("X", "W", "Z"), c, "M"), terms))
  scores <- construct_scores(fit)
  ols <- other$ref_ols_tiga_arah(scores[, "M"], scores[, "X"], scores[, "W"], scores[, "Z"])
  b <- fit$paths[c("X", "W", "Z", "X \u00d7 W", "X \u00d7 Z", "W \u00d7 Z", "X \u00d7 W \u00d7 Z"), "M"]
  same_numbers(b, utils::tail(ols$b, 7), 1e-10)
  slopes <- other$ref_slope3(ols$b)
  same_numbers(three_way_slopes(fit, fit$model$interactions[4, ]), slopes$slope$taksiran, 1e-10)
  same_numbers(slope_differences(fit), utils::head(slopes$beda$taksiran, 6), 1e-10)
})

test_that("F-29: PLSc dengan interaksi dan quadratic effect sama dengan pembanding", {
  other <- reference_052()
  data <- chain_data()
  names <- c("X", "W", "Z", "M")
  terms <- list(c("X", "W", "M"), c("X", "Z", "M"), c("W", "Z", "M"), c("X", "X", "M"), c("X", "W", "M", "Z"))
  fit <- estimate_pls(data, chain_model(names, lapply(names[1:3], c, "M"), terms), consistent = TRUE)
  equation <- list(M = c("X", "W", "Z", "X:W", "X:Z", "W:Z", "X:X", "X:W:Z"))
  result <- other$ref_plsc_nonlinear(as.matrix(data[, unlist(chain_blocks(names))]), chain_blocks(names), stats::setNames(rep("A", 4), names), equation)
  reference <- result$persamaan$M
  # Pembanding memakai pembagi n; engine melaporkan koefisien untuk skor berpembagi n - 1.
  size <- lengths(strsplit(equation$M, ":"))
  ours <- fit$paths[c("X", "W", "Z", "X \u00d7 W", "X \u00d7 Z", "W \u00d7 Z", "X\u00b2", "X \u00d7 W \u00d7 Z"), "M"]
  same_numbers(ours, reference$koef[equation$M] * sqrt(fit$n / (fit$n - 1))^(size - 1))
  same_numbers(fit$r2[["M"]], reference$R2)
})
