# F-25: index of moderated mediation dan conditional indirect effect.
# Data buatan: X -> M -> Y dengan moderator W pada ruas pilihan.
simulated <- function(n = 300, first = 0.3, second = 0, seed = 42) {
  withr::with_seed(seed, {
    x <- rnorm(n)
    w <- rnorm(n)
    m <- 0.4 * x + 0.2 * w + first * x * w + rnorm(n, sd = 0.8)
    y <- 0.5 * m + 0.1 * x + 0.1 * w + second * m * w + rnorm(n, sd = 0.8)
    data.frame(x = x, w = w, m = m, y = y)
  })
}
single <- lapply(c("X", "W", "M", "Y"), function(name) construct(name, tolower(name)))
main <- list(c("X", "M"), c("W", "M"), c("M", "Y"), c("X", "Y"), c("W", "Y"))
route_model <- function(...) pls_model(single, main, list(...))

test_that("F-25: index dan conditional effect sama dengan hasil kali koefisien lm()", {
  data <- simulated(second = 0.2)
  z <- as.data.frame(scale(data))
  first <- coef(lm(m ~ x * w, z))
  second <- coef(lm(y ~ m * w + x, z))
  one <- parameter_groups(estimate_pls(data, route_model(c("X", "W", "M"))))
  plain <- coef(lm(y ~ m + x + w, z))
  expect_equal(unname(one$moderated), unname(first["x:w"] * plain["m"]), tolerance = 1e-8)
  expect_equal(unname(one$conditional), unname((first["x"] + c(-1, 0, 1) * first["x:w"]) * plain["m"]), tolerance = 1e-8)
  expect_equal(names(one$moderated), "X -> M -> Y (W)")
  # Ruas kedua, dan moderator yang ditulis sebagai prediktor.
  simple <- coef(lm(m ~ x + w, z))
  two <- parameter_groups(estimate_pls(data, route_model(c("W", "M", "Y"))))$moderated
  expect_equal(two[["X -> M -> Y (W)"]], unname(simple["x"] * second["m:w"]), tolerance = 1e-8)
  # Kedua ruas dimoderasi W: tidak ada satu index, conditional effect-nya tetap ada.
  both <- parameter_groups(estimate_pls(data, route_model(c("X", "W", "M"), c("M", "W", "Y"))))
  expect_false("X -> M -> Y (W)" %in% names(both$moderated))
  level <- c(-1, 0, 1)
  expected <- (first["x"] + level * first["x:w"]) * (second["m"] + level * second["m:w"])
  expect_equal(unname(both$conditional[1:3]), expected, tolerance = 1e-8)
})

test_that("F-25: conditional effect pada rata-rata sama dengan indirect effect spesifik", {
  fit <- estimate_pls(simulated(), route_model(c("X", "W", "M")))
  groups <- parameter_groups(fit)
  expect_equal(groups$conditional[["X -> M -> Y (W mean)"]], groups$specific[["X -> M -> Y"]], tolerance = 1e-12)
  expect_equal(unname(diff(groups$conditional[1:3])), rep(unname(groups$moderated[1]), 2), tolerance = 1e-12)
})

test_that("F-25: rute dengan quadratic effect dan model tanpa interaksi tidak punya index", {
  data <- simulated()
  quadratic <- parameter_groups(estimate_pls(data, route_model(c("X", "X", "M"), c("M", "W", "Y"))))
  expect_false(any(startsWith(names(quadratic$moderated), "X -> M -> Y")))
  plain <- parameter_groups(estimate_pls(data, pls_model(single, main)))
  expect_length(plain$moderated, 0)
  expect_length(plain$conditional, 0)
})

test_that("F-25: temuan menyebut arah perubahan, atau bahwa buktinya belum cukup", {
  settings <- list(bootstrap = 300)
  text <- function(result) paste(vapply(result$findings, function(f) paste(f$title, f$text), ""), collapse = " ")
  strong <- run_analysis(simulated(first = 0.4), route_model(c("X", "W", "M")), settings)
  expect_match(text(strong), "Indirect effect yang bergantung pada moderator")
  expect_equal(nrow(strong$tables$moderated), 1)
  expect_false(includes_zero(strong$tables$moderated))
  none <- run_analysis(simulated(first = 0), route_model(c("X", "W", "M")), settings)
  expect_match(text(none), "belum cukup bukti")
  both <- run_analysis(simulated(first = 0.4, second = 0.2), route_model(c("X", "W", "M"), c("M", "W", "Y")), settings)
  expect_match(text(both), "lebih dari satu ruas")
  withr::local_options(simpulsem.language = "en")
  expect_match(text(run_analysis(simulated(first = 0.4), route_model(c("X", "W", "M")), settings)), "Indirect effects that depend on a moderator")
})

test_that("F-25: moderator dua nilai memakai indirect effect kedua kelompoknya", {
  data <- simulated(n = 400)
  data$w <- as.numeric(data$w > 0)
  data$m <- withr::with_seed(1, 0.1 * data$x + 0.6 * data$x * data$w + rnorm(400, sd = 0.6))
  data$y <- withr::with_seed(2, 0.6 * data$m + rnorm(400, sd = 0.6))
  fit <- estimate_pls(data, route_model(c("X", "W", "M")))
  route <- fit$model$moderated[[1]]
  z <- as.data.frame(scale(data))
  second <- coef(lm(y ~ m + x + w, z))[["m"]]
  first <- vapply(0:1, function(g) coef(lm(m ~ x, z[data$w == g, ]))[["x"]], 0)
  expect_equal(effect_at(fit, route, two_levels(fit, "W")), first * second, tolerance = 1e-8)
  result <- run_analysis(data, route_model(c("X", "W", "M")), list(bootstrap = 200))
  expect_match(paste(vapply(result$findings, function(f) f$text, ""), collapse = " "), "di kelompok rendah")
})

test_that("F-25: moderator berbeda di dua ruas: index disebut pada tiga tingkat moderator lain", {
  set.seed(5)
  n <- 500
  s <- matrix(rnorm(3 * n), n, dimnames = list(NULL, c("X", "W", "Z")))
  m <- .3 * s[, 1] + .4 * s[, 1] * s[, 2] + .8 * rnorm(n)
  data <- data.frame(s, M = m, Y = .4 * m * s[, 3] + .8 * rnorm(n))
  model <- pls_model(lapply(names(data), function(v) construct(v, v)), list(c("X", "M"), c("W", "M"), c("M", "Y"), c("Z", "Y")), list(c("X", "W", "M"), c("M", "Z", "Y")))
  result <- run_analysis(data, model, list(bootstrap = 200, seed = 1))
  fit <- estimate_pls(data, model)
  found <- Filter(function(m) identical(m$moderator, "W") && length(m$route) == 3, model$index$moderated)[[1]]
  expect_equal(found$others, "Z")
  b <- fit$paths
  expect_equal(index_at(fit, found, "Z"), unname(b["X \u00d7 W", "M"] * (b["M", "Y"] + c(-1, 0, 1) * b["M \u00d7 Z", "Y"])))
  titles <- vapply(result$findings, function(f) f$title, "")
  expect_true("Indirect effect dengan moderator di lebih dari satu ruas" %in% titles)
  expect_false("Moderated mediation belum terbukti" %in% titles)
})

test_that("F-09: cSEM cocok juga untuk persamaan di hilir konstruk yang dimoderasi", {
  skip_if_not_installed("cSEM")
  example <- example_survey(200)
  constructs <- lapply(example$model$constructs, function(name) construct(name, example$model$indicators[[name]]))
  model <- pls_model(constructs, list(c("Quality", "Satisfaction"), c("Image", "Satisfaction"), c("Satisfaction", "Loyalty")),
                     list(c("Quality", "Image", "Satisfaction")))
  fit <- estimate_pls(example$data, model)
  expect_equal(crosscheck_csem(fit)$status, "match")
  # Selisihnya tepat pembagi n dibanding n - 1, bukan beda rumus.
  expect_equal(estimate_csem(fit)$paths["Satisfaction", "Loyalty"] / fit$paths["Satisfaction", "Loyalty"], 199 / 200, tolerance = 1e-5)
})

test_that("F-25: batas interval di dekat nol dijelaskan dengan ya atau tidak", {
  table <- data.frame(parameter = c("a", "b"), estimate = c(.08, .08), lower = c(.0002, -.0002), upper = c(.16, .16))
  expect_equal(with_exclusion(table)$excludes, c("ya", "tidak"))
  expect_equal(with_exclusion(table[1:2]), table[1:2])
})

test_that("F-25: index bersama memakai nilai yang ada bila moderator lainnya bernilai dua", {
  set.seed(7)
  n <- 400
  s <- data.frame(X = rnorm(n), W = rnorm(n), Z = rep(c(0, 0, 0, 1), n / 4))
  s$M <- with(s, .3 * X + .4 * X * W) + .8 * rnorm(n)
  s$Y <- with(s, .2 * M + .4 * M * Z) + .8 * rnorm(n)
  model <- pls_model(lapply(names(s), function(v) construct(v, v)), list(c("X", "M"), c("W", "M"), c("M", "Y"), c("Z", "Y")), list(c("X", "W", "M"), c("M", "Z", "Y")))
  fit <- estimate_pls(s, model)
  m <- Filter(function(m) identical(m$moderator, "W") && length(m$route) == 3, model$index$moderated)[[1]]
  levels <- two_levels(fit, "Z")
  b <- fit$paths
  expected <- b["X \u00d7 W", "M"] * (b["M", "Y"] + levels * b["M \u00d7 Z", "Y"])
  expect_equal(index_at(fit, m, "Z", levels), unname(expected))
  expect_match(joint_index_text(fit, m), paste(number_text(expected[1]), "di kelompok rendahnya"), fixed = TRUE)
})
