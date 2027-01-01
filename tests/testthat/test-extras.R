# NCA (F-21), cIPMA, Gaussian copula (F-22), redundancy analysis (F-23), dan CVPAT (F-24)
formative_case <- function(n = 150, seed = 11) {
  withr::with_seed(seed, {
    x <- matrix(stats::rnorm(3 * n), n)
    construct <- x %*% c(0.5, 0.4, 0.3)
    y <- 0.6 * construct[, 1] + matrix(stats::rnorm(3 * n, sd = 0.6), n)
    data <- data.frame(x, y, construct[, 1] + stats::rnorm(n, sd = 0.3))
  })
  names(data) <- c("x1", "x2", "x3", "y1", "y2", "y3", "seluruh")
  data
}
formative_model <- function(global = "seluruh") {
  pls_model(list(list(name = "X", mode = "formative", indicators = c("x1", "x2", "x3"), global = global), construct("Y", c("y1", "y2", "y3"))), list(c("X", "Y")))
}

test_that("F-21: effect size dan tingkat yang diperlukan sama dengan hitungan tangan", {
  x <- c(0, 1, 2, 3, 4)
  y <- c(1, 0, 2, 2, 4)
  layout <- nca_layout(x)
  # CE-FDH: di atas tangga 1, 1, 2, 2 sampai 4 kosong 3 + 3 + 2 + 2 dari luas 16.
  expect_equal(nca_effect(layout, y, "ce_fdh"), 10 / 16)
  expect_equal(nca_required(layout, y, "ce_fdh", c(0, 1, 1.5, 2, 3, 4, 5)), c(NA, NA, 2, 2, 4, 4, Inf))
  # CR-FDH: garis regresi lewat (0, 1), (2, 2), dan (4, 4).
  line <- nca_line(nca_peers(layout, y))
  fit <- stats::coef(stats::lm(c(1, 2, 4) ~ c(0, 2, 4)))
  expect_equal(unname(line), unname(fit))
  # Garisnya dari (0, 5/6) sampai (4, 23/6) tidak menyentuh batas y, jadi daerah kosongnya trapesium.
  expect_equal(nca_effect(layout, y, "cr_fdh"), (19 / 6 + 1 / 6) / 2 * 4 / 16)
})

test_that("F-21: tanpa syarat, effect size nol dan tidak ada batas minimum", {
  x <- c(0, 0, 1, 2)
  y <- c(3, 0, 1, 2)
  expect_equal(nca_effect(nca_layout(x), y, "ce_fdh"), 0)
  expect_equal(nca_effect(nca_layout(x), y, "cr_fdh"), 0)
  expect_true(all(is.na(nca_required(nca_layout(x), y, "ce_fdh", c(0, 2, 3)))))
  expect_equal(nca_below(x, c(NA, 1)), c(0, 50))
})

test_that("F-21: sama dengan package NCA bila terpasang", {
  skip_if_not_installed("NCA")
  data <- withr::with_seed(5, data.frame(x = round(stats::rnorm(80), 1), y = round(stats::rnorm(80), 1)))
  data$y <- round(pmin(data$y, data$x + 1), 1)
  for (ceiling in c("ce_fdh", "cr_fdh")) {
    theirs <- NCA::nca_analysis(data, "x", "y", ceilings = ceiling, test.rep = 0)$summaries$x$params["Effect size", 1]
    expect_equal(nca_effect(nca_layout(data$x), data$y, ceiling), theirs, tolerance = 1e-10)
  }
})

test_that("F-21: cIPMA memakai sasaran pada skala 0 sampai 100", {
  example <- example_survey(120)
  result <- run_analysis(example$data, example$model, list(bootstrap = 0, ipma = "1-5", nca = "ce_fdh", nca_target = 70))
  map <- result$tables$cipma
  expect_identical(nrow(map), nrow(result$tables$ipma))
  expect_true(all(result$tables$nca$p >= 1 / 1001 & result$tables$nca$p <= 1))
  scores <- ipma_analysis(estimate_pls(example$data, example$model), "1-5")$scores
  reaching <- scores[scores[, map$target[1]] >= 70, map$construct[1]]
  expect_identical(map$necessary[1], "Ya")
  expect_equal(map$needed[1], min(reaching))
  expect_equal(map$below[1], 100 * mean(scores[, map$construct[1]] < map$needed[1] - 1e-9))
  expect_true(all(is.na(map$needed[map$necessary == "Tidak"])))
  # Hasil tidak bergantung pada banyaknya inti.
  again <- run_analysis(example$data, example$model, list(bootstrap = 0, ipma = "1-5", nca = "ce_fdh", nca_target = 70), cores = 2)
  expect_identical(again$tables$nca, result$tables$nca)
})

test_that("F-21 dan F-22: PLSc memberi penjelasan, bukan angka", {
  example <- example_survey(120)
  result <- run_analysis(example$data, example$model, list(bootstrap = 0, consistent = TRUE, nca = "ce_fdh", copula = TRUE))
  expect_null(result$tables$nca)
  expect_null(result$tables$copula)
  texts <- vapply(result$findings, function(f) f$text, "")
  expect_length(grep("tidak tersedia pada PLSc", texts), 2)
})

test_that("F-22: suku copula dan Anderson-Darling menurut rumusnya", {
  x <- c(3, 1, 2, 2)
  expect_equal(copula_term(x), stats::qnorm(1 / 8 + 3 / 4 * c(1, 0.25, 0.75, 0.75)))
  # Nilai untuk kolom pertama iris, dihitung dengan nortest::ad.test().
  expect_equal(anderson_darling(iris$Sepal.Length), 0.8892, tolerance = 1e-3)
})

test_that("F-22: endogenitas dikoreksi, dan prediktor normal tidak diperiksa", {
  n <- 2000
  scores <- withr::with_seed(21, {
    z <- matrix(stats::rnorm(2 * n), n)
    cause <- scale(stats::qgamma(stats::pnorm(z[, 1]), 0.5))[, 1]
    cbind(P = cause, Y = 0.5 * cause + 0.7 * (0.5 * z[, 1] + sqrt(0.75) * z[, 2]))
  })
  plain <- stats::cov(scores)[1, 2]
  corrected <- copula_regression(scores, "P", "P", "Y")
  expect_gt(plain, 0.7)
  expect_equal(corrected[["path"]], 0.5, tolerance = 0.12)
  # Data contoh: skor mendekati normal atau terlalu sedikit variasinya dilewati.
  example <- example_survey(200)
  plan <- copula_plan(estimate_pls(example$data, example$model))
  adjusted <- plan$statistic * (1 + 0.75 / 200 + 2.25 / 200^2)
  expect_identical(plan$reason == "normal", adjusted <= 0.752 & plan$reason != "discrete")
})

test_that("F-22: koefisien asli tidak berubah bila copula diperiksa", {
  example <- example_survey(150)
  plain <- run_analysis(example$data, example$model, list(bootstrap = 100))
  checked <- run_analysis(example$data, example$model, list(bootstrap = 100, copula = TRUE))
  expect_identical(checked$tables$paths, plain$tables$paths)
})

test_that("F-23: koefisien redundansi adalah korelasi majemuk, dengan responden kosong dilewati", {
  data <- formative_case()
  data$seluruh[1:10] <- NA
  result <- run_analysis(data, formative_model(), list(bootstrap = 200))
  table <- result$tables$redundancy
  by_lm <- sqrt(summary(stats::lm(seluruh ~ x1 + x2 + x3, data))$r.squared)
  expect_equal(table$estimate, by_lm, tolerance = 1e-10)
  expect_equal(table$adjusted, summary(stats::lm(seluruh ~ x1 + x2 + x3, data))$adj.r.squared, tolerance = 1e-10)
  expect_identical(table$n, 140L)
  expect_true(table$lower < table$estimate && table$estimate < table$upper)
  # Pertanyaan global tidak ikut ke model jalurnya.
  without <- run_analysis(data, formative_model(NULL), list(bootstrap = 200))
  expect_identical(without$tables$paths, result$tables$paths)
})

test_that("F-23: pertanyaan global yang salah ditolak, dan arah terbalik disebut", {
  data <- formative_case()
  expect_user_error(formative_model("x1"), "sudah menjadi indikator")
  expect_user_error(estimate_pls(data, formative_model("tidak ada")), "tidak ada di data")
  expect_user_error(pls_model(list(list(name = "X", mode = "reflective", indicators = "x1", global = "seluruh"), construct("Y", "y1")),
                              list(c("X", "Y"))), "konstruk formatif")
  data$seluruh <- -data$seluruh
  texts <- vapply(run_analysis(data, formative_model(), list(bootstrap = 0))$findings, function(f) f$text, "")
  expect_length(grep("berlawanan dengan konstruknya", texts), 1)
})

test_that("F-23: pertanyaan global lewat jembatan dan skrip", {
  skip_if_not_installed("jsonlite")
  data <- formative_case()
  started <- web_estimate(unlist(data, use.names = FALSE), names(data), names(data)[1:6], c("X", "Y"), c("formative", "reflective"), c(3, 3), FALSE, "X", "Y", NA,
                          list(bootstrap = 100), globals = c("seluruh", ""))
  jobs <- jsonlite::fromJSON(started)$value$jobs
  expect_identical(as.integer(jobs), c(100L, 100L))
  for (job in seq_along(jobs)) web_store(job, web_job(job))
  web_result()
  result <- jsonlite::fromJSON(web_present(), simplifyVector = FALSE)$value
  direct <- run_analysis(data, formative_model(), list(bootstrap = 100))
  table <- Filter(function(t) t$key == "redundancy", result$tables)[[1]]
  expect_equal(unlist(table$values[[match("lower", unlist(table$keys))]]), direct$tables$redundancy$lower)
  expect_match(result$script, "global = \"seluruh\"", fixed = TRUE)
})

test_that("F-24: CVPAT adalah uji t berpasangan atas loss setiap responden", {
  example <- example_survey(120)
  fit <- estimate_pls(example$data, example$model)
  prediction <- predict_pls(fit, folds = 5, repetitions = 2)
  losses <- attr(prediction, "losses")
  by_hand <- stats::t.test(rowMeans(losses$pls), rowMeans(losses$mean), paired = TRUE)
  table <- attr(prediction, "cvpat")
  overall <- table[table$benchmark == "mean" & is.na(table$construct), ]
  expect_equal(overall$t, unname(by_hand$statistic))
  expect_equal(overall$p, by_hand$p.value)
  # Setelah dibakukan, loss rata-rata data latih sedikit di atas satu.
  expect_equal(overall$other, 1, tolerance = 0.03)
  same <- compare_predictions(fit, fit, folds = 5, repetitions = 1)
  expect_true(all(same$difference == 0) && all(is.na(same$t)))
})

test_that("F-22: tanpa jalur yang layak diperiksa, hasil lain tetap tampil", {
  skip_if_not_installed("jsonlite")
  example <- example_survey(60)
  fit <- with_copula(estimate_pls(example$data, example$model))
  expect_true(all(fit$model$copula$reason != ""))
  for (bootstrap in c(0, 100)) {
    result <- run_analysis(example$data, example$model, list(bootstrap = bootstrap, copula = TRUE))
    expect_null(result$tables$copula)
    expect_length(grep("Tidak diperiksa", vapply(result$findings, function(f) f$text, "")), 1)
    expect_identical(result$tables$paths, run_analysis(example$data, example$model, list(bootstrap = bootstrap))$tables$paths)
  }
})

test_that("F-23: interval tidak bergantung pada urutan konstruk, dan jawaban yang terlalu sedikit disebut", {
  data <- cbind(formative_case(), stats::setNames(formative_case(seed = 12), c("a1", "a2", "a3", "b1", "b2", "b3", "umum")))
  blocks <- list(list(name = "X", mode = "formative", indicators = c("x1", "x2", "x3"), global = "seluruh"),
                 list(name = "A", mode = "formative", indicators = c("a1", "a2", "a3"), global = "umum"), construct("Y", c("y1", "y2", "y3")))
  table <- function(order) {
    found <- run_analysis(data, pls_model(blocks[order], list(c("X", "Y"), c("A", "Y"))), list(bootstrap = 100))$tables$redundancy
    found[order(found$construct), c("construct", "estimate", "lower", "upper")]
  }
  expect_equal(table(1:3), table(c(2, 1, 3)), ignore_attr = TRUE, tolerance = 1e-10)
  data$seluruh[-(1:3)] <- NA
  texts <- vapply(run_analysis(data, formative_model(), list(bootstrap = 0))$findings, function(f) f$text, "")
  expect_length(grep("terlalu sedikit responden", texts), 1)
})

test_that("F-21: pengukuran yang belum layak tidak ditafsirkan", {
  example <- example_survey(120)
  noise <- withr::with_seed(3, as.data.frame(lapply(example$data, function(x) sample(x))))
  first <- example$model$indicators[[1]]
  data <- example$data
  data[first] <- noise[first]
  result <- run_analysis(data, example$model, list(bootstrap = 0, ipma = "data", nca = "ce_fdh"))
  texts <- vapply(result$findings, function(f) f$text, "")
  expect_length(grep("Belum ditafsirkan", texts), 1)
  expect_true(all(is.na(result$tables$cipma$necessary)))
})
