# F-29: PLSc dengan interaksi dan higher-order construct.
reflective_blocks <- function(names, items = 1:3) lapply(names, function(name) construct(name, paste0(tolower(name), items)))

# Skor laten X, W, Y dengan interaksi 0,2 dan quadratic effect 0,1, loading 0,8.
nonlinear_data <- function(n, seed = 1, loading = 0.8) {
  withr::with_seed(seed, {
    latent <- matrix(stats::rnorm(2 * n), n) %*% chol(matrix(c(1, 0.3, 0.3, 1), 2))
    y <- 0.4 * latent[, 1] + 0.3 * latent[, 2] + 0.2 * (latent[, 1] * latent[, 2] - 0.3) + 0.1 * (latent[, 1]^2 - 1)
    latent <- cbind(latent, y + stats::rnorm(n, sd = sqrt(1 - stats::var(y))))
    data <- as.data.frame(loading * latent[, rep(1:3, each = 3)] + stats::rnorm(9 * n, sd = sqrt(1 - loading^2)))
  })
  stats::setNames(data, c(paste0("x", 1:3), paste0("w", 1:3), paste0("y", 1:3)))
}
nonlinear_model <- function(items = 1:3) {
  pls_model(reflective_blocks(c("X", "W", "Y"), items), list(c("X", "Y"), c("W", "Y")), list(c("X", "W", "Y"), c("X", "X", "Y")))
}

test_that("F-29: koreksi mengembalikan koefisien laten, sedangkan PLS biasa terlalu kecil", {
  data <- nonlinear_data(50000)
  truth <- c(0.4, 0.3, 0.2, 0.1)
  nodes <- c("X", "W", "X \u00d7 W", "X\u00b2")
  expect_equal(unname(estimate_pls(data, nonlinear_model(), consistent = TRUE)$paths[nodes, "Y"]), truth, tolerance = 0.05)
  expect_lt(estimate_pls(data, nonlinear_model())$paths[["X \u00d7 W", "Y"]], 0.17)
})

test_that("F-29: satu indikator berarti tanpa koreksi", {
  data <- nonlinear_data(200)
  plain <- estimate_pls(data, nonlinear_model(1))
  corrected <- estimate_pls(data, nonlinear_model(1), consistent = TRUE)
  expect_equal(corrected$paths, plain$paths, tolerance = 1e-12)
  expect_equal(corrected$r2, plain$r2, tolerance = 1e-12)
  expect_equal(corrected$product_mean, plain$product_mean, tolerance = 1e-12)
})

test_that("F-29: momen laten tidak bias untuk galat normal", {
  withr::with_seed(3, {
    eta <- stats::rexp(1e6) - 1
    y <- sqrt(0.7) * eta + stats::rnorm(1e6, sd = sqrt(0.3))
  })
  moments <- vapply(1:4, function(power) mean(latent_power(y, 0.7, power)), 0)
  expect_equal(moments, c(0, 1, 2, 9), tolerance = 0.05)
})

test_that("F-29: interaksi dua dan tiga arah sama dengan cSEM", {
  skip_on_cran()
  skip_if_not_installed("cSEM")
  expect_equal(crosscheck_csem(estimate_pls(nonlinear_data(400), nonlinear_model(), consistent = TRUE))$status, "match")
})

# Populasi Van Riel dkk. (2017): X -> H (0,4) -> Y (0,6), H disusun A, B, C.
composite_population <- function(loadings) {
  parts <- c("A", "B", "C")
  weight <- c(0.3, 0.5, 0.6)
  latent <- diag(5)
  latent[2:4, 2:4] <- c(1, 0.2, 0, 0.2, 1, 0.4, 0, 0.4, 1)
  with_order <- drop(latent[2:4, 2:4] %*% weight)
  latent[1, 2:4] <- latent[2:4, 1] <- 0.4 * with_order
  latent[5, 2:4] <- latent[2:4, 5] <- 0.6 * with_order
  latent[1, 5] <- latent[5, 1] <- 0.24
  owner <- rep(1:5, each = 4)
  sigma <- latent[owner, owner] * tcrossprod(unlist(loadings))
  diag(sigma) <- 1
  names <- c("X", parts, "Y")
  data <- as.data.frame(MASS::mvrnorm(100, rep(0, 20), sigma, empirical = TRUE))
  names(data) <- paste0(rep(tolower(names), each = 4), 1:4)
  order <- list(name = "H", mode = "formative", components = parts)
  model <- pls_model(c(reflective_blocks(names, 1:4), list(order)), list(c("X", "H"), c("H", "Y")))
  list(fit = estimate_pls(data, model, consistent = TRUE), weight = weight, loading = with_order, parts = parts)
}

test_that("F-29: higher-order construct formatif memulihkan populasi Van Riel dkk. (2017)", {
  skip_if_not_installed("MASS")
  same <- rep(list(c(0.6, 0.8, 0.6, 0.8)), 5)
  # Komponen dengan reliabilitas yang jauh berbeda: weight Mode B biasa memberi 0,392 dan 0,588.
  uneven <- same
  uneven[2:4] <- list(rep(0.5, 4), rep(0.93, 4), rep(0.67, 4))
  for (loadings in list(same, uneven)) {
    case <- composite_population(loadings)
    fit <- case$fit
    expect_equal(c(fit$paths["X", "H"], fit$paths["H", "Y"]), c(0.4, 0.6), tolerance = 1e-5)
    expect_equal(unname(fit$reported_weights[case$parts, "H"]), case$weight, tolerance = 1e-5)
    expect_equal(unname(fit$loadings[case$parts, "H"]), case$loading, tolerance = 1e-5)
  }
  # Model yang benar di populasi: SRMR saturated model mendekati nol.
  expect_lt(structural_data(list(fit = fit, bootstrap = NULL))$fit$value[1], 0.005)
})

test_that("F-29: higher-order construct reflektif memulihkan jalur laten", {
  n <- 50000
  data <- withr::with_seed(4, {
    x <- stats::rnorm(n)
    h <- 0.5 * x + stats::rnorm(n, sd = sqrt(0.75))
    parts <- 0.8 * h + matrix(stats::rnorm(3 * n, sd = 0.6), n)
    y <- 0.6 * h + stats::rnorm(n, sd = 0.8)
    as.data.frame(0.8 * cbind(x, parts, y)[, rep(1:5, each = 3)] + stats::rnorm(15 * n, sd = 0.6))
  })
  names <- c("X", "A", "B", "C", "Y")
  names(data) <- paste0(rep(tolower(names), each = 3), 1:3)
  order <- list(name = "H", mode = "reflective", components = c("A", "B", "C"))
  model <- pls_model(c(reflective_blocks(names), list(order)), list(c("X", "H"), c("H", "Y")))
  fit <- estimate_pls(data, model, consistent = TRUE)
  expect_equal(c(fit$paths["X", "H"], fit$paths["H", "Y"]), c(0.5, 0.6), tolerance = 0.03)
  expect_equal(unname(fit$loadings[c("A", "B", "C"), "H"]), rep(0.8, 3), tolerance = 0.03)
})

test_that("F-29: analisis lengkap menjelaskan asumsinya dan tetap dua bahasa", {
  result <- run_analysis(nonlinear_data(200), nonlinear_model(), list(consistent = TRUE, bootstrap = 200))
  titles <- vapply(result$findings, function(f) f$title, "")
  expect_true("PLSc dan quadratic effect" %in% titles)
  expect_true(all(is.finite(result$tables$slopes$estimate)))
  expect_equal(nrow(result$tables$slopes), 6)
  plain <- run_analysis(nonlinear_data(200), nonlinear_model(), list(bootstrap = 200))
  expect_true("Bandingkan dengan PLSc" %in% vapply(plain$findings, function(f) f$title, ""))
})

test_that("F-29: komponen higher-order construct yang mustahil membuat solusinya tidak layak", {
  set.seed(49)
  found <- FALSE
  for (k in 1:40) {
    n <- 100
    parts <- matrix(rnorm(3 * n), n) %*% chol(matrix(.95, 3, 3) + diag(.05, 3))
    whole <- drop(scale(rowSums(parts)))
    x <- drop(.4 * whole + sqrt(.84) * rnorm(n))
    y <- drop(.4 * whole + sqrt(.84) * rnorm(n))
    data <- do.call(cbind, lapply(list(x, parts[, 1], parts[, 2], parts[, 3], y), function(v) .6 * v + .8 * matrix(rnorm(3 * n), n)))
    names <- c("X", "A", "B", "C", "Y")
    data <- stats::setNames(as.data.frame(data), unlist(lapply(names, paste0, 1:3)))
    model <- pls_model(c(lapply(names, function(v) construct(v, paste0(v, 1:3))), list(list(name = "H", mode = "formative", components = c("A", "B", "C")))),
                       list(c("X", "H"), c("H", "Y")))
    fit <- tryCatch(estimate_pls(data, model, consistent = TRUE), simpulsem_user_error = function(e) NULL)
    if (is.null(fit) || !any(abs(fit$lower$correlation) > 1 + 1e-8)) next
    found <- TRUE
    expect_true(length(inadmissible_reasons(fit)) > 0)
    expect_false(is_usable(fit))
  }
  expect_true(found)
})
