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
  expect_user_error(bootstrap_pls(fit, 100, level = 1), "Tingkat kepercayaan")
})

test_that("FR-008 F-07: tolok ukur LM sama dengan lm() dan tanpa kebocoran data uji", {
  example <- example_survey(80)
  model <- example$model
  x <- as.matrix(example$data)
  train <- x[1:60, ]
  test <- x[61:80, ]
  source <- unlist(model$indicators[model$exogenous])
  settings <- list(scheme = "path", consistent = FALSE)
  predicted <- predict_fold(train, test, model, settings, source, "LOY1")
  reference <- stats::lm(LOY1 ~ ., as.data.frame(train[, c("LOY1", source)]))
  expect_equal(drop(predicted$lm), unname(stats::predict(reference, as.data.frame(test))), ignore_attr = TRUE)
  expect_equal(drop(predicted$mean), rep(mean(train[, "LOY1"]), 20))
  # Nilai endogen pada data uji tidak boleh memengaruhi prediksi.
  changed <- test
  changed[, c("LOY1", "PUAS1")] <- 7
  again <- predict_fold(train, changed, model, settings, source, "LOY1")
  expect_equal(again$pls, predicted$pls)
})

test_that("FR-007 F-06: hasil sama berapa pun banyaknya inti", {
  skip_on_cran()
  fit <- example_fit()
  expect_identical(bootstrap_pls(fit, 250, cores = 2)$tables, bootstrap_pls(fit, 250)$tables)
})

test_that("F-06: tanda konstruk tidak berbalik antarsampel", {
  # Dua butir formatif berlawanan arah: jumlah indikator hampir nol.
  data <- with_seed(4, {
    a <- stats::rnorm(300)
    data.frame(x1 = a + stats::rnorm(300, sd = 0.6), x2 = -a + stats::rnorm(300, sd = 0.6),
               y = 0.6 * a + stats::rnorm(300, sd = 0.8))
  })
  model <- pls_model(list(construct("X", c("x1", "x2"), "formative"), construct("Y", "y")), list(c("X", "Y")))
  row <- bootstrap_pls(estimate_pls(data, model), 300)$tables$paths
  expect_lt(row$se, 0.1)
  expect_false(includes_zero(row))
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
