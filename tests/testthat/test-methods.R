# Kontrak metode (ADR-010)

# Metode tiruan: hasilnya tidak membawa pengaturan PLS apa pun dan tidak
# menyediakan skor. Bila metode ini dapat dipasang tanpa mengubah berkas lain,
# kontraknya cukup.
as_equal <- function(fit) {
  fit$settings <- list(missing = "mean")
  class(fit) <- "equal_fit"
  fit
}
equal_method <- function() {
  analysis_method(
    "equal", "Equal weights",
    defaults = list(missing = "mean", bootstrap = 5000, level = 0.95, seed = 123),
    check = function(settings) check_choice(settings$missing, "Missing", MISSING_METHODS),
    estimate = function(data, model, settings) as_equal(estimate_pls(data, model, missing = settings$missing))
  )
}

with_second_method <- function(env = parent.frame()) {
  testthat::local_mocked_bindings(analysis_methods = function() list(pls_method(), equal_method()), .env = env)
  registerS3method("provides", "equal_fit", function(fit) c("loadings", "paths"), envir = asNamespace("simpulsem"))
  again <- function(fit, x, model = fit$model, start = NULL) as_equal(fit_matrix(x, model, list(scheme = "path", consistent = FALSE)))
  registerS3method("refit", "equal_fit", again, envir = asNamespace("simpulsem"))
}

test_that("FR-032: metode kedua dipasang tanpa mengubah bagian lain, dan modul mengikuti kemampuannya", {
  with_second_method()
  example <- example_survey(120)
  result <- run_analysis(example$data, example$model, list(method = "equal", bootstrap = 100))
  expect_identical(result$settings$method, "equal")
  expect_true(all(c("indicators", "paths", "htmt") %in% names(Filter(NROW, result$tables))))
  groups <- list(name = "g", values = rep(c("a", "b"), 60), first = "a", second = "b")
  expect_no_error(run_analysis(example$data, example$model, list(method = "equal", bootstrap = 100), group = groups))
  expect_length(intersect(c("assumptions", "prediction", "ipma", "slopes"), names(result$tables)), 0)
  expect_match(report_script(example$model, result$settings), "method = \"equal\"", fixed = TRUE)
  expect_no_match(report_script(example$model, result$settings), "crosscheck_csem")
  expect_user_error(complete_settings(list(method = "equal", scheme = "path")), "scheme")
})

test_that("FR-032: metode yang tidak dikenal ditolak, dan PLS menjadi bawaan", {
  expect_user_error(complete_settings(list(method = "cbsem")), "Metode analisis")
  expect_identical(complete_settings(list())$method, "pls")
})

test_that("FR-033: skala IPMA per kolom sama dengan skala umum bila batasnya sama", {
  example <- example_survey(150)
  fit <- estimate_pls(example$data, example$model)
  scales <- stats::setNames(rep(list(c(1, 7)), ncol(example$data)), names(example$data))
  expect_equal(ipma_analysis(fit, "columns", scales)$table, ipma_analysis(fit, "1-7")$table)
})

test_that("FR-033: indikator berskala lain memakai batasnya sendiri; yang kosong disebut", {
  example <- example_survey(150)
  plain <- ipma_analysis(estimate_pls(example$data, example$model), "1-7")
  data <- example$data
  first <- names(data)[1]
  data[[first]] <- (data[[first]] - 1) * 10 # skala 0 sampai 60
  fit <- estimate_pls(data, example$model)
  scales <- stats::setNames(rep(list(c(1, 7)), ncol(data)), names(data))
  scales[[first]] <- c(0, 60)
  expect_equal(ipma_analysis(fit, "columns", scales)$table, plain$table)
  result <- run_analysis(data, example$model, list(bootstrap = 0, ipma = "columns", scales = scales[-2]))
  text <- Filter(function(f) grepl("IPMA", f$title), result$findings)[[1]]$text
  expect_match(text, paste0("\"", names(data)[2], "\""), fixed = TRUE)
  script <- report_script(example$model, result$settings)
  expect_match(script, "scales = list(", fixed = TRUE)
  expect_no_error(parse(text = script))
  expect_user_error(complete_settings(list(ipma = "columns", scales = list(a = c(7, 1)))), "scales")
})

test_that("indikator yang nyaris tidak berkorelasi tidak menggagalkan bootstrap", {
  model <- pls_model(list(
    list(name = "A", mode = "reflective", indicators = c("A1", "A2")),
    list(name = "B", mode = "reflective", indicators = c("B1", "B2"))
  ), list(c("A", "B")))
  data <- with_seed(3, code = {
    common <- stats::rnorm(60)
    as.data.frame(lapply(c(A1 = 1, A2 = 2, B1 = 3, B2 = 4), function(k) pmin(5, pmax(1, round(3 + 0.45 * common + stats::rnorm(60))))))
  })
  fit <- estimate_pls(data, model)
  draws <- bootstrap_chunk(fit, 1, 100, 1)
  htmt <- which(rep(names(fit$model$index$labels), lengths(fit$model$index$labels)) == "htmt")
  draws[1:3, 1 + htmt] <- Inf
  tables <- bootstrap_summary(fit, draws, 0.95, 1)$tables
  expect_true(all(is.finite(tables$paths$lower)))
  expect_true(is.na(tables$htmt$se) && is.finite(tables$htmt$lower) && !is.nan(tables$htmt$upper))
  r <- diag(4)
  r[1, 3] <- r[3, 1] <- 0.3
  expect_identical(htmt_matrix(r, fit$model)[1, 2], Inf)
})
