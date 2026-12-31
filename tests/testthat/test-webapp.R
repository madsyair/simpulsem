# FR-012: jembatan ke peramban
reply <- function(json) jsonlite::fromJSON(json, simplifyVector = FALSE)

run_web <- function(example, settings, values = unlist(example$data, use.names = FALSE)) {
  model <- example$model
  edges <- model$index$edges
  reply(web_estimate(values, names(example$data), names(example$data), model$constructs, unname(model$mode), lengths(model$indicators),
                     FALSE, model$constructs[edges[, 1]], model$constructs[edges[, 2]], NA, settings))
}

test_that("FR-012: JSON sah untuk teks sulit dan angka kosong", {
  skip_if_not_installed("jsonlite")
  value <- list(teks = "a\"b\\c\n\u00e9", angka = c(1 / 3, NA), kosong = NULL, daftar = list(), satu = list(1), ya = TRUE)
  parsed <- reply(to_json(value))
  expect_equal(parsed$teks, value$teks)
  expect_equal(parsed$angka, list(1 / 3, NULL))
  expect_equal(parsed$satu, list(1))
  expect_true(parsed$ya)
})

test_that("FR-012: hasil lewat jembatan sama dengan run_analysis()", {
  skip_if_not_installed("jsonlite")
  example <- example_survey(80)
  settings <- list(bootstrap = 250)
  started <- run_web(example, settings)
  expect_equal(started$value$chunks, list(100, 100, 50))
  draws <- unlist(Map(web_chunk, 1:3, c(100, 100, 50)))
  result <- {
    web_result(draws, 250)
    reply(web_present("-99"))$value
  }
  direct <- run_analysis(example$data, example$model, settings)
  keys <- vapply(result$tables, function(t) t$key, "")
  paths <- result$tables[[match("paths", keys)]]
  expect_equal(unlist(paths$values[[3]]), direct$tables$paths$estimate)
  expect_equal(unlist(paths$values[[7]]), direct$tables$paths$lower)
  expect_equal(keys[1:4], c("indicators", "reliability", "htmt", "fornell_larcker"))
  expect_match(result$script, "missing_codes = \"-99\"", fixed = TRUE)
  expect_length(result$answers, 3)
  # Ganti bahasa menyajikan ulang hasil yang sama tanpa menghitung lagi.
  withr::local_options(simpulsem.language = "en")
  english <- reply(web_present())$value
  expect_equal(english$answers[[1]]$verdict, "Significant, positive")
  expect_equal(english$answers[[1]]$estimate, result$answers[[1]]$estimate)
})

test_that("FR-012: galat pengguna dikembalikan sebagai pesan", {
  skip_if_not_installed("jsonlite")
  example <- example_survey(80)
  bad <- run_web(example, list(bootstrap = 5))
  expect_false(bad$ok)
  expect_match(bad$message, "antara 100")
  file <- withr::local_tempfile(lines = c("x,nama", "1,Ani", "-99,Budi"))
  survey <- reply(web_import(file))$value
  expect_equal(survey$suspects, list(-99))
  expect_equal(survey$ignored[[1]]$example, "Ani")
  expect_length(reply(web_example())$value$constructs, 4)
})

test_that("P1: nama konstruk yang sama dengan nama kolom tidak mengubah judul", {
  example <- example_survey(80)
  model <- pls_model(list(construct("p", paste0("QUA", 1:3)), construct("value", paste0("LOY", 1:3))), list(c("p", "value")))
  shown <- display_tables(result_tables(estimate_pls(example$data, model)))
  table <- Filter(function(t) t$key == "fornell_larcker", shown)[[1]]
  expect_equal(table$labels, c("Konstruk", "p", "value"))
  expect_equal(table$types, c("text", "number", "number"))
  expect_false(anyNA(diag(as.matrix(as.data.frame(table$values[-1])))))
})

test_that("R14: perhitungan yang dibatalkan tidak mengubah hasil sebelumnya", {
  skip_if_not_installed("jsonlite")
  example <- example_survey(80)
  run_web(example, list(bootstrap = 100))
  web_result(web_chunk(1, 100), 100)
  before <- web_present()
  run_web(example, list(bootstrap = 100, consistent = TRUE))
  expect_identical(web_present(), before)
})

test_that("T1: skrip R unduhan selalu dapat dibaca R", {
  settings <- complete_settings(list())
  model <- example_survey(20)$model
  for (answers in list(NULL, answer_codes(NA, NA), c("Sangat \"baik\"" = 5, STS = 1))) {
    expect_type(parse(text = report_script(model, settings, "", answers)), "expression")
  }
})
