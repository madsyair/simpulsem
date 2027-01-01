curved <- function(quad = 0, method = 0, n = 300) {
  withr::with_seed(4, {
    a <- stats::rnorm(n)
    b <- 0.4 * a + sqrt(1 - 0.16) * stats::rnorm(n)
    y <- 0.4 * a + 0.3 * b + quad * (a^2 - 1) + 0.75 * stats::rnorm(n)
    shared <- stats::rnorm(n)
    measure <- function(x, name) {
      columns <- replicate(3, sqrt(1 - method) * (0.8 * as.numeric(scale(x)) + 0.6 * stats::rnorm(n)) + sqrt(method) * shared)
      stats::setNames(as.data.frame(columns), paste0(name, 1:3))
    }
    data <- cbind(measure(a, "A"), measure(b, "B"), measure(y, "Y"))
  })
  constructs <- lapply(c("A", "B", "Y"), function(name) construct(name, paste0(name, 1:3)))
  estimate_pls(data, pls_model(constructs, list(c("A", "Y"), c("B", "Y"))))
}

test_that("F-19: full collinearity VIF sama dengan regresi pada semua konstruk lain", {
  fit <- curved()
  scores <- as.data.frame(construct_scores(fit))
  by_hand <- vapply(names(scores), function(name) 1 / (1 - summary(stats::lm(stats::reformulate(setdiff(names(scores), name), name), scores))$r.squared), 0)
  expect_equal(full_collinearity(fit), by_hand)
  expect_lt(max(by_hand), VIF_COMMON_METHOD)
  expect_gt(max(full_collinearity(curved(method = 0.6))), VIF_COMMON_METHOD)
})

test_that("F-20: uji linearitas sama dengan anova() dan menemukan hubungan melengkung", {
  fit <- curved(quad = 0.3)
  scores <- as.data.frame(construct_scores(fit))
  by_hand <- stats::anova(stats::lm(Y ~ A + B, scores), stats::lm(Y ~ A + B + I(A^2) + I(B^2), scores))[2, "Pr(>F)"]
  expect_equal(linearity_tests(fit), c(Y = by_hand))
  expect_lt(by_hand, 0.001)
  expect_gt(linearity_tests(curved()), 0.05)
})

test_that("F-20: quadratic effect yang sudah di model dan prediktor dua nilai tidak diuji ulang", {
  example <- example_survey(200)
  example$data$QUA1 <- rep(0:1, 100)
  model <- pls_model(list(construct("Q", "QUA1"), construct("L", paste0("LOY", 1:3))), list(c("Q", "L")))
  expect_true(is.na(linearity_tests(estimate_pls(example$data, model))))
  bent <- pls_model(list(construct("I", paste0("IMA", 1:3)), construct("L", paste0("LOY", 1:3))), list(c("I", "L")), list(c("I", "I", "L")))
  expect_true(is.na(linearity_tests(estimate_pls(example$data, bent))))
})

test_that("F-15: skewness dan kurtosis di R sama dengan di aplikasi", {
  expect_equal(unname(sample_shape(c(1, 2, 2, 3, 3, 3, 4, 9, NA))), c(2.076018008801386, 5.066920917799065))
  expect_true(all(is.na(sample_shape(rep(2, 9)))))
})

test_that("FR-031: tabel asumsi jujur tentang yang tidak dapat diuji", {
  example <- example_survey(200)
  result <- run_analysis(example$data, example$model, list(bootstrap = 0))
  table <- result$tables$assumptions
  expect_equal(sum(grepl("Tidak dapat diuji di sini", table$verdict)), 2)
  found <- Filter(function(f) identical(f$table, "assumptions"), result$findings)
  expect_equal(unique(vapply(found, function(f) f$stage, "")), "solution")
  fit <- curved(quad = 0.3, method = 0.6)
  expect_equal(vapply(judge_assumptions(fit), function(f) f$status, ""), rep("warn", length(judge_assumptions(fit))))
  expect_gte(sum(assumption_rows(fit, 0.95)$status == "warn"), 1)
})

test_that("FR-031: yang tidak diuji tidak dinyatakan bersih", {
  example <- example_survey(200)
  two <- pls_model(list(construct("I", paste0("IMA", 1:3)), construct("L", paste0("LOY", 1:3))), list(c("I", "L")), list(c("I", "I", "L")))
  found <- judge_assumptions(estimate_pls(example$data, two))[[1]]
  expect_match(found$text, "tidak dapat diuji")
  expect_no_match(found$text, "melengkung")
  fit <- estimate_pls(example$data, example$model)
  fit$n <- 2 * length(fit$model$constructs) - 1
  expect_true(all(is.na(full_collinearity(fit))))
  expect_false(common_method_warning(full_collinearity(fit)))
})
