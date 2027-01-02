# Pembanding terbit untuk model reputasi perusahaan, contoh bawaan SmartPLS.
# Sumber angka:
# - SmartPLS 4, studi kasus bab 5 sampai 7 buku Hair dkk. (2022, edisi ke-3),
#   https://www.smartpls.com/primer-book-case-studies/
# - MICOM: Henseler, Ringle & Sarstedt (2016), Table IV dan langkah 3.
# Angka terbit dibulatkan, jadi toleransinya setengah satuan angka terakhir.
with_switching_costs <- function() {
  items <- function(prefix, n) paste0(prefix, "_", seq_len(n))
  base <- reputation()$model
  constructs <- lapply(base$constructs, function(name) construct(name, base$indicators[[name]], base$mode[[name]]))
  edges <- base$index$edges
  paths <- lapply(seq_len(nrow(edges)), function(k) base$constructs[edges[k, ]])
  pls_model(c(constructs, list(construct("SC", items("switch", 4)))), c(paths, list(c("SC", "CUSL"))), list(c("CUSA", "SC", "CUSL")))
}

test_that("F-01 sampai F-04: weight, loading, path, R2, dan f2 sama dengan SmartPLS 4", {
  fit <- estimate_pls(reputation()$data, reputation()$model)
  groups <- parameter_groups(fit)
  formative <- c(
    0.202, 0.041, 0.106, -0.005, 0.160, 0.398, 0.229, 0.190, 0.468, 0.177, 0.194, 0.340, 0.199,
    0.306, 0.037, 0.406, 0.080, 0.416, 0.414, 0.201, 0.658
  )
  loadings <- c(
    0.741, 0.570, 0.749, 0.664, 0.787, 0.856, 0.722, 0.627, 0.846, 0.690, 0.573, 0.717, 0.638,
    0.771, 0.571, 0.838, 0.617, 0.848, 0.755, 0.506, 0.891
  )
  expect_published(groups$weights[1:21], formative)
  expect_lte(max(abs(groups$loadings[1:21] - loadings)), 0.001)
  expect_published(groups$paths, c(0.430, 0.295, 0.059, 0.086, 0.380, 0.117, 0.178, 0.167, 0.146, 0.436, 0.006, 0.344, 0.505))
  expect_published(fit$r2[c("COMP", "CUSL", "LIKE", "CUSA")], c(0.631, 0.562, 0.558, 0.292))
  expect_published(c(fit$f2["LIKE", "CUSA"], fit$f2["LIKE", "CUSL"], fit$f2["COMP", "CUSA"], fit$f2["COMP", "CUSL"]), c(0.159, 0.138, 0.018, 0.000))
  expect_published(groups$total[c("QUAL -> CUSL", "CSOR -> CUSL", "ATTR -> CUSL", "PERF -> CUSL")], c(0.248, 0.105, 0.101, 0.089))
  expect_published(groups$specific[c("COMP -> CUSA -> CUSL", "LIKE -> CUSA -> CUSL")], c(0.074, 0.220))
  expect_published(max(indicator_vif(fit)[1:21]), 2.269)
})

test_that("F-09: interaksi, f2, dan simple slopes sama dengan SmartPLS 4", {
  fit <- estimate_pls(reputation()$data, with_switching_costs())
  term <- fit$model$interactions$term
  expect_published(c(fit$paths[term, "CUSL"], fit$paths["CUSA", "CUSL"], fit$f2[term, "CUSL"]), c(-0.071, 0.467, 0.014))
  expect_published(simple_slopes(fit)[c(1, 3)], c(0.538, 0.396))
  expect_published(fit$reliability["SC", c("rho_a", "ave")], c(0.858, 0.705))
  expect_published(parameter_groups(fit)$htmt[c("COMP <-> SC", "LIKE <-> SC")], c(0.850, 0.802))
})

test_that("F-06: interval bootstrap dekat dengan SmartPLS 4", {
  skip_on_cran()
  bootstrap <- bootstrap_pls(estimate_pls(reputation()$data, reputation()$model), samples = 2000, seed = 1)
  paths <- bootstrap$tables$paths
  lower <- c(0.299, 0.162, -0.048, -0.016, 0.246, -0.022, 0.067, 0.044, 0.012, 0.316, -0.100, 0.236, 0.420)
  upper <- c(0.558, 0.418, 0.164, 0.195, 0.500, 0.252, 0.284, 0.292, 0.279, 0.545, 0.114, 0.451, 0.584)
  # SmartPLS memakai bias correction dan sampel acak lain; batas 0,03 sekitar setengah galat baku.
  expect_lt(max(abs(c(paths$lower - lower, paths$upper - upper))), 0.03)
  expect_equal(includes_zero(paths), lower <= 0 & upper >= 0)
})

test_that("F-07: RMSE PLSpredict dekat dengan SmartPLS 4", {
  table <- predict_pls(estimate_pls(reputation()$data, reputation()$model), seed = 1)
  table <- table[table$construct == "CUSL", ]
  # Fold acaknya berbeda. Ikut menilai jawaban kosong yang sudah diisi mean mendekatkan RMSE PLS, tetapi menjauhkan RMSE LM.
  expect_lt(max(abs(c(table$rmse_pls, table$rmse_lm) - c(1.300, 1.523, 1.531, 1.310, 1.542, 1.569))), 0.02)
  expect_true(all(table$rmse_pls < table$rmse_lm))
})

test_that("F-11: MICOM sama dengan Henseler, Ringle & Sarstedt (2016)", {
  data <- reputation()$data
  group <- list(name = "servicetype", values = data$servicetype, first = "1", second = "2")
  micom <- compare_groups(data, reputation()$model, group, list(bootstrap = 0))$micom
  micom <- micom[match(c("ATTR", "COMP", "CSOR", "CUSA", "CUSL", "LIKE", "PERF", "QUAL"), micom$construct), ]
  expect_published(micom$c, c(0.9930, 0.9982, 0.9851, 1, 0.9999, 0.9998, 0.9795, 0.9608), 4)
  expect_published(micom$mean, c(-0.0641, 0.0595, 0.0720, -0.0967, -0.0597, -0.0542, -0.0227, -0.0098), 4)
  expect_published(micom$variance, c(0.1938, 0.1386, -0.1025, 0.2331, -0.0662, 0.0155, 0.0418, 0.1580), 4)
})

test_that("F-23: redundancy analysis sama dengan SmartPLS 4", {
  case <- reputation()
  drivers <- c(ATTR = 0.874, CSOR = 0.857, PERF = 0.811, QUAL = 0.805)
  model <- case$model
  constructs <- lapply(model$constructs, function(name) {
    c(construct(name, model$indicators[[name]], model$mode[[name]]), if (name %in% names(drivers)) list(global = paste0(tolower(name), "_global")))
  })
  paths <- lapply(seq_len(nrow(model$index$edges)), function(k) model$constructs[model$index$edges[k, ]])
  table <- redundancy_summary(estimate_pls(case$data, pls_model(constructs, paths)), list(level = 0.95))
  expect_published(table$estimate[match(names(drivers), table$construct)], drivers)
})

# Model reputasi sederhana: tanpa keempat konstruk formatif.
simple_reputation <- function(moderated = FALSE) {
  items <- function(prefix, n) paste0(prefix, "_", seq_len(n))
  constructs <- list(construct("COMP", items("comp", 3)), construct("LIKE", items("like", 3)), construct("CUSA", "cusa"), construct("CUSL", items("cusl", 3)))
  paths <- list(c("COMP", "CUSA"), c("LIKE", "CUSA"), c("COMP", "CUSL"), c("LIKE", "CUSL"), c("CUSA", "CUSL"))
  if (!moderated) return(pls_model(constructs, paths))
  pls_model(c(constructs, list(construct("SC", items("switch", 4)))), c(paths, list(c("SC", "CUSL"))), list(c("CUSA", "SC", "CUSL")))
}

test_that("F-01: skor konstruk sama dengan CRP_dataset_std.csv dari pls-sem.net", {
  # Semua 336 baris dicocokkan oleh alat cocokkan-smartpls.R (selisih terbesar 6e-10). Datanya tidak boleh disebarkan
  # ulang (DATA.md), jadi di sini hanya ringkasan file itu: korelasi, momen ketiga, dan momen keempat.
  # File itu membakukan dengan pembagi n.
  scores <- construct_scores(estimate_pls(reputation()$data, simple_reputation(), missing = "casewise"))
  expect_identical(nrow(scores), 336L)
  scores <- unname(scores[, c("COMP", "LIKE", "CUSA", "CUSL")]) * sqrt(336 / 335)
  correlations <- c(0.646063867949, 0.431945595757, 0.449536663653, 0.531315608379, 0.611890591332, 0.691985349963)
  expect_equal(stats::cor(scores)[lower.tri(diag(4))], correlations, tolerance = 1e-8)
  expect_equal(colMeans(scores^3), c(-0.447145548300, -0.275952770445, -0.769246249381, -1.005031775446), tolerance = 1e-8)
  expect_equal(colMeans(scores^4), c(2.73021531053, 2.36197898725, 3.72932298598, 3.57073346269), tolerance = 1e-8)
})

test_that("F-09: koefisien, standard error, dan simple slopes sama dengan contoh SmartPLS 3", {
  result <- run_analysis(reputation()$data, simple_reputation(TRUE), list(scheme = "factor", bootstrap = 1000))
  paths <- result$tables$paths
  # Tanda SC terbalik di contoh itu: arah skor konstruk memang sembarang.
  expect_equal(paths$estimate[1:6], c(0.161973459525514, 0.423951302833396, -0.0167603454143465, 0.319514155880456, 0.462712356881953, 0.0724151860301351),
               tolerance = 1e-6)
  # SmartPLS 3 membakukan skor dengan pembagi n, SimpulSEM dengan n - 1, sebelum mengalikannya.
  expect_equal(paths$estimate[7] * sqrt(343 / 344), -0.0718544900101258, tolerance = 1e-5)
  expect_lt(max(abs(paths$se / c(0.0654, 0.0594, 0.0595, 0.0573, 0.0464, 0.0576, 0.0315) - 1)), 0.1)
  expect_lt(max(abs(result$tables$slopes$se / c(0.0398, 0.0464, 0.0686) - 1)), 0.1)
})

test_that("F-14 dan F-21: cIPMA sama dengan template Excel Hauff dkk. (2024)", {
  fit <- estimate_pls(reputation()$data, reputation()$model)
  result <- ipma_analysis(fit, "1-7")
  table <- result$table[result$table$target == "CUSL", ]
  table <- table[match(c("COMP", "CUSA", "LIKE"), table$construct), ]
  expect_published(table$importance, c(0.095, 0.608, 0.531))
  expect_published(table$performance, c(67.725, 74.004, 57.541))
  below <- vapply(c("COMP", "CUSA"), function(name) {
    score <- result$scores[, name]
    nca_below(score, nca_required(nca_layout(score), result$scores[, "CUSL"], "cr_fdh", 80))
  }, 0)
  expect_published(below, c(1.163, 6.105))
})

test_that("F-08: moderated mediation sama dengan contoh SmartPLS 4", {
  base <- with_switching_costs()
  constructs <- lapply(reputation()$model$constructs, function(name) construct(name, base$indicators[[name]], base$mode[[name]]))
  edges <- reputation()$model$index$edges
  paths <- lapply(seq_len(nrow(edges)), function(k) reputation()$model$constructs[edges[k, ]])
  switching <- list(construct("SC", paste0("switch_", 1:4)))
  found <- estimate_pls(reputation()$data, pls_model(c(constructs, switching), c(paths, list(c("SC", "CUSA"))), list(c("COMP", "SC", "CUSA"))))$paths
  interaction <- found[grep("COMP . SC", rownames(found)), "CUSA"]
  expect_published(c(found["COMP", "CUSA"], found["LIKE", "CUSA"], interaction, found["CUSA", "CUSL"]), c(0.095, 0.376, 0.057, 0.505))
  expect_published(interaction * found["CUSA", "CUSL"], 0.029)
})

test_that("F-25: index of moderated mediation sama dengan kedua contoh SmartPLS 4", {
  skip_on_cran()
  # Contoh 2 memakai model lengkap dengan SC memoderasi CUSA -> CUSL.
  second <- run_analysis(reputation()$data, with_switching_costs(), list(bootstrap = 2000))$tables$moderated
  row <- second[second$parameter == "COMP -> CUSA -> CUSL (SC)", ]
  expect_lt(abs(row$estimate - 0.146 * -0.071), 2e-4)
  expect_lt(abs(row$se / 0.0063 - 1), 0.1)
  expect_true(includes_zero(row))
  # Hair dkk. (2026), PLS-SEM Using R, edisi 2, bab 8: index LIKE -0,031 [-0,0636; -0,0044], COMP -0,010.
  like <- second[second$parameter == "LIKE -> CUSA -> CUSL (SC)", ]
  expect_published(c(like$estimate, row$estimate), c(-0.031, -0.010))
  expect_lt(max(abs(c(like$lower, like$upper) - c(-0.0636, -0.0044))), 0.005)
})
