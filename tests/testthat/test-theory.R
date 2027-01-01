# Sifat teori yang dipakai engine, diuji terhadap bentuk bukunya.

# Iterasi PLS pada skor responden, seperti ditulis di buku (path weighting scheme).
score_iteration <- function(x, model, iterations) {
  z <- scale(x[, model$item])
  weights <- model$outer / rep(apply(z %*% model$outer, 2, stats::sd), each = nrow(model$outer))
  for (k in seq_len(iterations)) {
    scores <- z %*% weights
    inner <- inner_weights(stats::cor(scores), model$inner, "path")
    proxy <- scores %*% inner
    weights <- model$outer
    for (j in seq_along(model$constructs)) {
      rows <- model$block[[j]]
      weights[rows, j] <- if (model$mode[j] == "formative") stats::lm.fit(z[, rows, drop = FALSE], proxy[, j])$coefficients else stats::cov(z[, rows], proxy[, j])
    }
    weights <- weights / rep(apply(z %*% weights, 2, stats::sd), each = nrow(weights))
  }
  weights
}

test_that("F-01: iterasi skor dan iterasi korelasi sama", {
  case <- reputation()
  fit <- estimate_pls(case$data, case$model)
  from_scores <- score_iteration(impute_mean(fit$raw), case$model, fit$iterations)
  expect_lt(max(abs(abs(unname(from_scores)) - abs(unname(fit$weights)))), 1e-10)
})

test_that("F-07: PLSpredict berhenti bila satu fold tidak konvergen", {
  fit <- example_fit()
  local_mocked_bindings(DEFAULT_MAX_ITERATIONS = 1, .package = "simpulsem")
  expect_user_error(predict_pls(fit, folds = 5, repetitions = 1), "tidak konvergen di salah satu fold")
})
