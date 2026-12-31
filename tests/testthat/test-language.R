# FR-016
test_that("FR-016: bawaan bahasa Inggris, dan bahasa tidak sah ditolak", {
  withr::local_options(simpulsem.language = NULL)
  expect_equal(set_language(), "en")
  expect_user_error(pls_model(list(), list()), "at least two constructs")
  expect_equal(number_text(0.5), "0.500")
  expect_equal(percent_text(c(0.95)), "95%")
  expect_equal(percent_text(0.975), "97.5%")
  expect_error(set_language("fr"))
  set_language("id")
  expect_equal(number_text(-0.0001), "0,000")
})

test_that("FR-016: kedua bahasa memberi putusan yang sama dan tidak tercampur", {
  case <- reputation()
  results <- lapply(c("en", "id"), function(language) {
    withr::local_options(simpulsem.language = language)
    result <- run_analysis(case$data, case$model, list(bootstrap = 200))
    c(result, list(shown = display_tables(result$tables)))
  })
  field <- function(result, name) vapply(result$findings, function(f) f[[name]], "")
  expect_equal(field(results[[1]], "status"), field(results[[2]], "status"))
  expect_equal(results[[1]]$tables$paths, results[[2]]$tables$paths)
  words <- function(result) {
    tables <- unlist(lapply(result$shown, function(t) c(t$title, t$note, t$labels)))
    tolower(paste(c(field(result, "title"), field(result, "text"), tables, result$sentences, result$answers$verdict), collapse = " "))
  }
  expect_no_match(words(results[[1]]), "\\b(yang|tidak|dengan|pada|atau|belum|indikator|jalur)\\b")
  expect_no_match(words(results[[2]]), "\\b(the|with|which|should|between|below)\\b")
})

test_that("FR-016: skala Likert berbahasa Inggris juga dikenali", {
  file <- withr::local_tempfile(lines = c("a,b", "Agree,Strongly disagree", "Neutral,Disagree", "Strongly agree,"))
  expect_equal(read_survey(file)$data, data.frame(a = c(4, 3, 5), b = c(1, 2, NA)))
})
