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

test_that("F-07: Q2predict mendekati nol bila tidak ada hubungan", {
  data <- with_seed(8, as.data.frame(matrix(stats::rnorm(1200), 300, dimnames = list(NULL, c("a1", "a2", "b1", "b2")))))
  model <- pls_model(list(construct("A", c("a1", "a2")), construct("B", c("b1", "b2"))), list(c("A", "B")))
  prediction <- predict_pls(estimate_pls(data, model))
  expect_lt(max(prediction$q2_predict), 0.02)
  strong <- predict_pls(example_fit(250))
  expect_gt(min(strong$q2_predict), 0.05)
})
