# Sebagian besar uji membaca pesan berbahasa Indonesia; bahasa Inggris diuji di
# test-language.R.
set_language("id")

construct <- function(name, indicators, mode = "reflective") {
  list(name = name, mode = mode, indicators = indicators)
}

# Model reputasi perusahaan (Hair dkk.), data dari paket seminr.
reputation <- function() {
  testthat::skip_if_not_installed("seminr")
  data <- seminr::corp_rep_data
  data[data == -99] <- NA
  drivers <- c("QUAL", "PERF", "CSOR", "ATTR")
  model <- pls_model(
    list(
      construct("QUAL", paste0("qual_", 1:8), "formative"),
      construct("PERF", paste0("perf_", 1:5), "formative"),
      construct("CSOR", paste0("csor_", 1:5), "formative"),
      construct("ATTR", paste0("attr_", 1:3), "formative"),
      construct("COMP", paste0("comp_", 1:3)), construct("LIKE", paste0("like_", 1:3)),
      construct("CUSA", "cusa"), construct("CUSL", paste0("cusl_", 1:3))
    ),
    c(lapply(drivers, c, "COMP"), lapply(drivers, c, "LIKE"),
      list(c("COMP", "CUSA"), c("LIKE", "CUSA"), c("COMP", "CUSL"), c("LIKE", "CUSL"), c("CUSA", "CUSL")))
  )
  list(data = data, model = model)
}

example_fit <- function(n = 120, ...) {
  example <- example_survey(n)
  estimate_pls(example$data, example$model, ...)
}

expect_user_error <- function(code, pattern) {
  testthat::expect_error(code, pattern, class = "simpulsem_user_error")
}

# Hasil PLS yang hanya membawa model dan pengaturannya, untuk predict_fold().
like <- function(model, settings) structure(list(model = model, settings = settings), class = "pls_fit")

# Angka terbit dibulatkan, jadi toleransinya setengah satuan angka terakhir.
expect_published <- function(actual, published, digits = 3) {
  expect_lte(max(abs(unname(actual) - published)), 0.5 * 10^-digits + 1e-9)
}
