# FR-003 FR-004 FR-005 FR-006; F-01 F-02 F-03 F-04 F-05 F-08
test_that("FR-003 F-01 F-02: koefisien sama dengan yang diterbitkan Hair dkk. (2022, bab 6)", {
  case <- reputation()
  fit <- estimate_pls(case$data, case$model)
  published <- c(
    "QUAL -> COMP" = 0.430, "PERF -> COMP" = 0.295, "CSOR -> COMP" = 0.059, "ATTR -> COMP" = 0.086,
    "QUAL -> LIKE" = 0.380, "PERF -> LIKE" = 0.117, "CSOR -> LIKE" = 0.178, "ATTR -> LIKE" = 0.167,
    "COMP -> CUSA" = 0.146, "LIKE -> CUSA" = 0.436, "COMP -> CUSL" = 0.006, "LIKE -> CUSL" = 0.344,
    "CUSA -> CUSL" = 0.505
  )
  # Buku mencetak tiga desimal, jadi toleransinya setengah satuan terakhir.
  expect_lt(max(abs(parameter_groups(fit)$paths[names(published)] - published)), 5.1e-4)
  expect_lt(max(abs(fit$r2 - c(COMP = 0.631, LIKE = 0.558, CUSA = 0.292, CUSL = 0.562))), 5.1e-4)
})

test_that("F-01 F-05: semua skema dan PLSc sama dengan cSEM", {
  skip_if_not_installed("cSEM")
  case <- reputation()
  for (scheme in c("path", "factor", "centroid")) {
    for (consistent in c(FALSE, TRUE)) {
      check <- crosscheck_csem(estimate_pls(case$data, case$model, scheme, consistent))
      expect_equal(check$status, "match")
      expect_lt(check$max_difference, 1e-6)
    }
  }
})

test_that("FR-005 FR-006 F-03 F-04 F-08: ukuran mutu sama dengan seminr dan cSEM", {
  skip_if_not_installed("seminr")
  skip_if_not_installed("cSEM")
  example <- example_survey()
  fit <- estimate_pls(example$data, example$model)
  measurement <- do.call(seminr::constructs, lapply(example$model$constructs, function(name) {
    seminr::composite(name, example$model$indicators[[name]])
  }))
  structure <- seminr::relationships(
    seminr::paths(from = c("Quality", "Image"), to = "Satisfaction"),
    seminr::paths(from = "Satisfaction", to = "Loyalty")
  )
  reference <- suppressMessages(seminr::estimate_pls(example$data, measurement, structure))
  summary <- summary(reference)
  names <- rownames(fit$reliability)
  expect_equal(unname(fit$reliability[, "alpha"]), unname(summary$reliability[names, "alpha"]), tolerance = 1e-6)
  expect_equal(unname(fit$reliability[, "rho_a"]), unname(summary$reliability[names, "rhoA"]), tolerance = 1e-5)
  expect_equal(unname(fit$reliability[, "rho_c"]), unname(summary$reliability[names, "rhoC"]), tolerance = 1e-5)
  expect_equal(unname(fit$reliability[, "ave"]), unname(summary$reliability[names, "AVE"]), tolerance = 1e-5)

  htmt <- summary$validity$htmt
  ours <- htmt_matrix(fit$r, example$model)[names, names]
  theirs <- unclass(htmt)[names, names]
  expect_equal(ours[lower.tri(ours)], as.numeric(theirs[lower.tri(theirs)]), tolerance = 1e-6)
  # seminr menghitung f2 dengan mengestimasi ulang bobot tanpa prediktornya, jadi
  # acuan yang definisinya sama (skor konstruk tetap) adalah cSEM.
  syntax <- csem_syntax(example$model)
  data <- stats::setNames(as.data.frame(fit$z), syntax$iv)
  csem <- cSEM::csem(data, syntax$text, .disattenuate = FALSE)
  f2 <- cSEM::assess(csem, "f2")$F2
  expect_equal(fit$f2["Quality", "Satisfaction"], f2["lv3", "lv1"], tolerance = 1e-4)
  expect_equal(fit$f2["Satisfaction", "Loyalty"], f2["lv4", "lv3"], tolerance = 1e-4)
})

test_that("FR-006 F-02: pengaruh total = langsung + semua rute tidak langsung", {
  case <- reputation()
  fit <- estimate_pls(case$data, case$model)
  groups <- parameter_groups(fit)
  from_qual <- groups$specific[grepl("^QUAL .*CUSL$", names(groups$specific))]
  expect_length(from_qual, 4)
  expect_equal(groups$total[["QUAL -> CUSL"]], sum(from_qual))
  # Buku mencetak pengaruh total QUAL -> CUSL 0,248.
  expect_lt(abs(groups$total[["QUAL -> CUSL"]] - 0.248), 5.1e-4)
})

test_that("F-08: SRMR nol bila model menghasilkan korelasi data persis", {
  loadings <- matrix(c(0.8, 0.7, 0, 0, 0, 0, 0.9, 0.6), 4)
  correlation <- matrix(c(1, 0.5, 0.5, 1), 2)
  r <- loadings %*% correlation %*% t(loadings)
  diag(r) <- 1
  model <- list(mode = c("reflective", "reflective"), block = list(1:2, 3:4))
  expect_equal(srmr(r, loadings, correlation, model), 0)
  r[1, 2] <- r[2, 1] <- r[1, 2] + 0.1
  expect_equal(srmr(r, loadings, correlation, model), sqrt(0.1^2 / 10))
})

test_that("F-08: SRMR model estimasi sama dengan cSEM dan mengenali panah yang salah", {
  skip_if_not_installed("cSEM")
  example <- example_survey(500)
  fit_srmr <- function(model) {
    fit <- estimate_pls(example$data, model)
    implied <- implied_correlation(fit$correlation, fit$paths, model)
    syntax <- csem_syntax(model)
    reference <- cSEM::csem(stats::setNames(as.data.frame(fit$raw), syntax$iv), syntax$text, .disattenuate = FALSE)
    ours <- srmr(fit$r, fit$loadings, implied, model)
    expect_equal(ours, cSEM::calculateSRMR(reference), tolerance = 1e-4)
    ours
  }
  k <- example$model$constructs
  items <- lapply(k, function(name) construct(name, example$model$indicators[[name]]))
  wrong <- pls_model(items, list(c("Loyalty", "Image"), c("Image", "Quality"), c("Quality", "Satisfaction")))
  expect_gt(fit_srmr(wrong), fit_srmr(example$model) + 0.03)
})

test_that("F-03 F-04 F-08: nilai mutu dihitung tangan pada matriks kecil", {
  r <- matrix(c(1, 0.6, 0.3, 0.2, 0.6, 1, 0.4, 0.1, 0.3, 0.4, 1, 0.5, 0.2, 0.1, 0.5, 1), 4)
  model <- pls_model(list(construct("A", c("a1", "a2")), construct("B", c("b1", "b2"))), list(c("A", "B")))
  # rerata heterotrait 0,25; monotrait 0,6 dan 0,5
  expect_equal(htmt_matrix(r, model)["A", "B"], 0.25 / sqrt(0.6 * 0.5))
  expect_equal(unname(outer_vif(r, model)), c(1, 1, 0, 0) / (1 - 0.6^2) + c(0, 0, 1, 1) / (1 - 0.5^2))
  expect_equal(cronbach_alpha(r[1:2, 1:2]), 2 * 0.6 / 1.6)
  expect_equal(composite_reliability(c(0.8, 0.7)), 1.5^2 / (1.5^2 + 0.36 + 0.51))
  # dua prediktor berkorelasi 0,5: beta = (0,6 - 0,5 * 0,4) / 0,75
  c3 <- matrix(c(1, 0.5, 0.6, 0.5, 1, 0.4, 0.6, 0.4, 1), 3, dimnames = rep(list(c("X", "Z", "Y")), 2))
  inner <- c3 * 0
  inner[c("X", "Z"), "Y"] <- 1
  s <- structural_model(c3, inner)
  expect_equal(s$paths[c("X", "Z"), "Y"], c(X = 0.4 / 0.75, Z = 0.1 / 0.75))
  r2 <- (0.4 * 0.6 + 0.1 * 0.4) / 0.75
  expect_equal(s$r2[["Y"]], r2)
  expect_equal(s$f2["X", "Y"], (r2 - 0.4^2) / (1 - r2))
  expect_equal(s$vif["X", "Y"], 1 / 0.75)
})

test_that("FR-004 F-05: PLSc memulihkan koefisien populasi pada sampel besar", {
  example <- example_survey(20000, seed = 1)
  fit <- estimate_pls(example$data, example$model, consistent = TRUE)
  # Data dibulatkan ke skala 1-7, jadi toleransi mencakup galat pembulatan.
  expect_equal(fit$paths["Quality", "Satisfaction"], 0.5, tolerance = 0.05)
  expect_equal(fit$paths["Satisfaction", "Loyalty"], 0.6, tolerance = 0.05)
  plain <- estimate_pls(example$data, example$model)
  expect_lt(plain$paths["Satisfaction", "Loyalty"], 0.55)
})

test_that("FR-003: hasil tidak berubah oleh satuan ukur dan urutan baris", {
  example <- example_survey(100)
  fit <- estimate_pls(example$data, example$model)
  scaled <- estimate_pls(example$data[100:1, ] * 10 + 3, example$model)
  expect_equal(fit$paths, scaled$paths, tolerance = 1e-8)
  expect_output(print(fit), "Konvergen")
})

test_that("FR-009: pemeriksaan silang mendeteksi hasil yang diubah", {
  skip_if_not_installed("cSEM")
  fit <- example_fit()
  fit$paths["Satisfaction", "Loyalty"] <- fit$paths["Satisfaction", "Loyalty"] + 0.01
  expect_equal(crosscheck_csem(fit)$status, "mismatch")
})

test_that("F-03 F-08: ukuran mutu mengikuti rumusnya", {
  fit <- example_fit(150)
  expect_equal(unname(adjusted_r2(fit)["Satisfaction"]), unname(1 - (1 - fit$r2["Satisfaction"]) * 149 / 147))
  larcker <- fornell_larcker(fit)
  expect_equal(larcker[2, "Image"], sqrt(fit$reliability["Image", "ave"]), ignore_attr = TRUE)
  expect_equal(larcker[2, "Quality"], fit$correlation["Image", "Quality"])

  # Konstruk satu indikator: korelasi monotrait 1, jadi HTMT = rerata korelasi
  # mutlak dibagi akar rerata korelasi monotrait konstruk lain.
  model <- pls_model(list(construct("A", "QUA1"), construct("B", c("SAT1", "SAT2"))), list(c("A", "B")))
  r <- stats::cor(example_survey(150)$data)
  small <- estimate_pls(example_survey(150)$data, model)
  expect_equal(htmt_matrix(small$r, model)["B", "A"], mean(abs(r["QUA1", c("SAT1", "SAT2")])) / sqrt(r["SAT1", "SAT2"]))
})

test_that("F-08: korelasi dalam blok formatif tidak masuk SRMR dan model estimasi berbeda dari saturated", {
  loadings <- matrix(c(0.8, 0.7, 0, 0, 0, 0, 0.9, 0.6), 4)
  correlation <- matrix(c(1, 0.5, 0.5, 1), 2)
  r <- loadings %*% correlation %*% t(loadings)
  diag(r) <- 1
  r[1, 2] <- r[2, 1] <- 0
  model <- list(mode = c("formative", "reflective"), block = list(1:2, 3:4))
  expect_equal(srmr(r, loadings, correlation, model), 0)
  case <- example_survey(200)
  wrong <- pls_model(lapply(c("Quality", "Image", "Satisfaction", "Loyalty"), function(n) construct(n, case$model$indicators[[n]])),
                     list(c("Quality", "Satisfaction"), c("Image", "Loyalty")))
  fit <- result_tables(estimate_pls(case$data, wrong))$fit$value
  expect_gt(fit[2], fit[1] + 0.01)
})

test_that("F-05 N2: rho_A di atas 1 menggugurkan PLSc, tetapi hanya peringatan pada PLS standar", {
  fit <- example_fit(consistent = TRUE)
  fit$rho_a[1] <- 1.1
  expect_match(inadmissible_reasons(fit), "rho_A")
  fit$rho_a[1] <- 0.9
  fit$loadings[1, 1] <- 1.1
  expect_match(inadmissible_reasons(fit), "loading")
  standard <- example_fit()
  standard$rho_a[1] <- standard$reliability[1, "rho_a"] <- 1.1
  expect_length(inadmissible_reasons(standard), 0)
  expect_true(any(vapply(judge_reliability(standard), function(f) grepl("rho_A tidak", f$title), NA)))
  expect_equal(unname(cell_statuses(standard)$reliability$rho_a[1]), "warn")
})
