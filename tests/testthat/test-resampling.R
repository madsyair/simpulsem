# FR-007 FR-008; F-06 F-07
test_that("FR-007 F-06: benih sama memberi hasil sama dan tidak mengubah keadaan acak", {
  fit <- example_fit()
  set.seed(9)
  before <- .Random.seed
  first <- bootstrap_pls(fit, 100, seed = 5)
  expect_identical(.Random.seed, before)
  expect_identical(first, bootstrap_pls(fit, 100, seed = 5))
  expect_false(identical(first$tables$paths, bootstrap_pls(fit, 100, seed = 6)$tables$paths))
})

test_that("F-06: galat baku mendekati rumus teori pada regresi sederhana", {
  # Dua konstruk satu indikator: koefisien jalur = korelasi Pearson, dengan
  # galat baku asimtotik (1 - r^2) / sqrt(n) pada data normal bivariat.
  n <- 400
  data <- with_seed(3, {
    x <- stats::rnorm(n)
    data.frame(x = x, y = 0.5 * x + sqrt(0.75) * stats::rnorm(n))
  })
  model <- pls_model(list(construct("X", "x"), construct("Y", "y")), list(c("X", "Y")))
  fit <- estimate_pls(data, model)
  r <- stats::cor(data$x, data$y)
  expect_equal(fit$paths["X", "Y"], r)
  row <- bootstrap_pls(fit, 2000, seed = 1)$tables$paths
  expect_equal(row$se, (1 - r^2) / sqrt(n), tolerance = 0.15)
  expect_true(row$lower < r && r < row$upper)
  expect_equal(row$t, row$estimate / row$se)
})

test_that("FR-007: masukan di luar batas ditolak", {
  fit <- example_fit()
  expect_user_error(bootstrap_pls(fit, 10), "antara 100")
  expect_user_error(bootstrap_pls(fit, 100.5), "bilangan bulat")
  expect_user_error(bootstrap_pls(fit, 100, level = 1), "Confidence level")
})

test_that("FR-008 F-07: tolok ukur LM sama dengan lm() dan tanpa kebocoran data uji", {
  example <- example_survey(80)
  model <- example$model
  x <- as.matrix(example$data)
  train <- x[1:60, ]
  test <- x[61:80, ]
  source <- unlist(model$indicators[model$exogenous])
  settings <- list(scheme = "path", consistent = FALSE)
  predicted <- predict_fold(train, test, like(model, settings), source, "LOY1")
  reference <- stats::lm(LOY1 ~ ., as.data.frame(train[, c("LOY1", source)]))
  expect_equal(drop(predicted$lm), unname(stats::predict(reference, as.data.frame(test))), ignore_attr = TRUE)
  expect_equal(drop(predicted$mean), rep(mean(train[, "LOY1"]), 20))
  # Nilai endogen pada data uji tidak boleh memengaruhi prediksi.
  changed <- test
  changed[, c("LOY1", "SAT1")] <- 7
  again <- predict_fold(train, changed, like(model, settings), source, "LOY1")
  expect_equal(again$pls, predicted$pls)
})

test_that("FR-007 F-06: hasil sama berapa pun banyaknya inti", {
  skip_on_cran()
  fit <- example_fit()
  expect_identical(bootstrap_pls(fit, 250, cores = 2)$tables, bootstrap_pls(fit, 250)$tables)
})

test_that("F-06 N1 U1: jalur yang sebenarnya nol jarang dinyatakan didukung", {
  skip_on_cran()
  model <- function(mode) {
    pls_model(list(construct("X", paste0("x", 1:4), mode), construct("Y", c("y1", "y2"))), list(c("X", "Y")))
  }
  supported <- function(mode) {
    mean(vapply(1:60, function(seed) {
      data <- with_seed(seed, {
        x <- if (mode == "formative") matrix(stats::rnorm(400), 100) else 0.5 * stats::rnorm(100) + matrix(stats::rnorm(400, sd = 0.87), 100)
        y <- 0.8 * stats::rnorm(100) + matrix(stats::rnorm(200, sd = 0.6), 100)
        stats::setNames(as.data.frame(cbind(x, y)), c(paste0("x", 1:4), "y1", "y2"))
      })
      !includes_zero(bootstrap_pls(estimate_pls(data, model(mode)), 200)$tables$paths)
    }, NA))
  }
  # Taraf nyata 5%; batas 12% dilampaui secara kebetulan pada < 2% percobaan.
  expect_lt(supported("formative"), 0.12)
  expect_lt(supported("reflective"), 0.12)
})

test_that("F-06: konstruk yang arahnya berbalik antarsampel diperingatkan", {
  data <- with_seed(4, {
    a <- stats::rnorm(300)
    data.frame(x1 = a + stats::rnorm(300, sd = 0.6), x2 = -a + stats::rnorm(300, sd = 0.6),
               y = 0.6 * a + stats::rnorm(300, sd = 0.8))
  })
  model <- pls_model(list(construct("X", c("x1", "x2"), "formative"), construct("Y", "y")), list(c("X", "Y")))
  expect_match(judge_flips(bootstrap_pls(estimate_pls(data, model), 300))[[1]]$text, "\"X\"")
  expect_length(judge_flips(bootstrap_pls(example_fit(250), 200)), 0)
})

test_that("F-06: potongan memakai aliran acak berbeda dan setiap responden berpeluang sama", {
  fit <- example_fit()
  expect_false(identical(bootstrap_chunk(fit, 1, 5, 1), bootstrap_chunk(fit, 2, 5, 1)))
  picked <- integer(0)
  testthat::local_mocked_bindings(bootstrap_draw = function(fit, rows, width) {
    picked <<- c(picked, rows)
    rep(0, width + 1)
  })
  bootstrap_chunk(fit, 1, 100, 1)
  expect_gt(stats::chisq.test(tabulate(picked, fit$n))$p.value, 0.001)
})

test_that("F-06 U2: sampel PLSc hanya dibuang bila korelasinya mustahil", {
  fit <- example_fit(consistent = TRUE)
  respond <- function(...) {
    changed <- utils::modifyList(fit, list(...))
    testthat::local_mocked_bindings(fit_matrix = function(...) changed)
    bootstrap_draw(fit, 1:2, 3)[1]
  }
  expect_equal(respond(), DRAW_OK)
  expect_equal(respond(rho_a = c(a = 1.2)), DRAW_IMPROPER)
  expect_equal(respond(r2 = c(a = 1.2)), DRAW_INADMISSIBLE)
  expect_equal(respond(converged = FALSE), DRAW_FAILED)
})

test_that("B1: bootstrap yang gagal tidak menghapus estimasi titik", {
  example <- example_survey(60)
  testthat::local_mocked_bindings(bootstrap_draw = function(fit, rows, width) c(DRAW_FAILED, rep(NA_real_, width)))
  result <- run_analysis(example$data, example$model, list(bootstrap = 100))
  expect_equal(result$findings[[2]]$status, "bad")
  expect_true(all(is.finite(result$tables$paths$estimate)))
  expect_true(all(result$answers$code == "hold"))
})

test_that("F-06: nilai p dan batas interval mengikuti definisinya", {
  model <- pls_model(list(construct("X", "x"), construct("Y", "y")), list(c("X", "Y")))
  data <- with_seed(1, data.frame(x = stats::rnorm(50), y = stats::rnorm(50)))
  fit <- estimate_pls(data, model)
  width <- length(unlist(model$index$labels))
  draws <- cbind(0, matrix(seq(0, 1, length.out = 101), 101, width))
  row <- bootstrap_summary(fit, draws, 0.9, 1)$tables$paths
  expect_equal(c(row$lower, row$upper), c(0.05, 0.95))
  expect_equal(row$p, 2 * stats::pt(-abs(row$estimate / stats::sd(draws[, 2])), 100))
  draws[1:3, 1] <- DRAW_INADMISSIBLE
  expect_equal(bootstrap_summary(fit, draws, 0.9, 1)$inadmissible, 3)
  draws[1:60, 1] <- DRAW_FAILED
  expect_user_error(bootstrap_summary(fit, draws, 0.9, 1), "separuh")
})

test_that("F-07: sel kosong tidak dinilai dan tidak membocorkan data uji", {
  example <- example_survey(120)
  example$data$LOY1[1:40] <- NA
  fit <- estimate_pls(example$data, example$model)
  expect_equal(sum(is.na(fit$raw)), 40)
  full <- predict_pls(estimate_pls(example_survey(120)$data, example$model), repetitions = 2)
  gaps <- predict_pls(fit, repetitions = 2)
  loy <- gaps$indicator == "LOY1"
  expect_equal(gaps$rmse_pls[loy], full$rmse_pls[loy], tolerance = 0.25)
  expect_true(all(gaps$mae_pls < gaps$rmse_pls))
})

test_that("F-07: Q2predict mendekati nol bila tidak ada hubungan", {
  data <- with_seed(8, as.data.frame(matrix(stats::rnorm(1200), 300, dimnames = list(NULL, c("a1", "a2", "b1", "b2")))))
  model <- pls_model(list(construct("A", c("a1", "a2")), construct("B", c("b1", "b2"))), list(c("A", "B")))
  prediction <- predict_pls(estimate_pls(data, model))
  expect_lt(max(prediction$q2_predict), 0.02)
  strong <- predict_pls(example_fit(250))
  expect_gt(min(strong$q2_predict), 0.05)
})

test_that("F-07: galat LM dan imputasi memakai data latih saja", {
  example <- example_survey(80)
  fit <- estimate_pls(example$data, example$model)
  prediction <- predict_pls(fit, folds = 4, repetitions = 1, seed = 3)
  # LM dengan lipatan yang sama, dihitung ulang dengan lm().
  fold <- with_seed(3, sample(rep(1:4, length.out = 80)))
  source <- unlist(example$model$indicators[example$model$exogenous])
  errors <- unlist(lapply(1:4, function(k) {
    reference <- stats::lm(LOY1 ~ ., example$data[fold != k, c("LOY1", source)])
    example$data$LOY1[fold == k] - stats::predict(reference, example$data[fold == k, ])
  }))
  expect_equal(prediction$rmse_lm[prediction$indicator == "LOY1"], sqrt(mean(errors^2)))

  train <- as.matrix(example$data[1:60, ])
  train[1:20, "QUA1"] <- NA
  test <- as.matrix(example$data[61:80, ])
  test[1, "QUA1"] <- NA
  settings <- list(scheme = "path", consistent = FALSE)
  filled <- test
  filled[1, "QUA1"] <- mean(train[, "QUA1"], na.rm = TRUE)
  expect_equal(predict_fold(train, test, like(example$model, settings), source, "LOY1")$pls,
               predict_fold(train, filled, like(example$model, settings), source, "LOY1")$pls)
})
