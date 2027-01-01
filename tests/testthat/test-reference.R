# F-11 sampai F-14: engine dibandingkan dengan implementasi pembanding yang
# ditulis terpisah dari algoritmanya (tests/reference/referensi.R), memakai
# permutasi dan sampel bootstrap yang sama.
compare_with_reference <- function(data, group, mode, limits = c(1, 7)) {
  file <- test_path("../reference/referensi.R")
  skip_if_not(file.exists(file), "referensi.R tidak ikut dalam paket")
  other <- new.env()
  source(file, local = other)
  blocks <- list(Q = paste0("QUA", 1:3), I = paste0("IMA", 1:3), S = paste0("SAT", 1:3), L = "LOY1")
  paths <- list(c("Q", "I"), c("Q", "S"), c("I", "S"), c("S", "L"))
  spec <- list(blocks = blocks, mode = mode, paths = do.call(rbind, paths))
  model <- pls_model(Map(function(n) construct(n, blocks[[n]], if (mode[[n]] == "A") "reflective" else "formative"), names(blocks)), paths)
  settings <- complete_settings(list(bootstrap = 100))
  pair <- group_pair(data, model, settings, list(name = "g", values = group, first = 1, second = 2))
  n <- pair$size
  plan <- with_seed(11, list(
    perm = t(replicate(60, sample.int(sum(n)))),
    rows = lapply(n, function(k) matrix(sample.int(k, 60 * k, TRUE), 60))
  ))
  r <- stats::cor(pooled_z(pair$pooled))
  width <- 3 * length(blocks) + length(compared_parameters(pair$pooled))
  permuted <- t(apply(plan$perm, 1, function(p) permutation_draw(pair, seq_len(sum(n)) %in% p[seq_len(n[1])], r, width)))
  size <- length(unlist(model$index$labels))
  boot <- Map(function(fit, rows) t(apply(rows, 1, function(i) bootstrap_draw(fit, i, size))), pair$fits, plan$rows)
  kinds <- data.frame(kind = c("first", "second", "permutation"))
  ours <- summarise_groups(pair, kinds, c(boot, list(permuted)), settings)

  near <- function(x, y, tolerance = 1e-5) expect_lt(max(abs(unname(x) - unname(y))), tolerance)
  micom <- other$ref_micom(data, spec, group, perm = plan$perm)
  several <- lengths(blocks) > 1
  near(ours$micom$c, micom$c)
  near(ours$micom$c_p[several], micom$p_c[several], 1e-12)
  near(ours$micom$mean, micom$d_mean)
  near(ours$micom$variance, micom$d_var)
  near(permuted[, 1 + seq_len(3 * length(blocks))], do.call(cbind, micom$acak))

  direct <- ours$paths[ours$paths$kind == "paths", ]
  key <- sub(" -> ", "->", direct$parameter, fixed = TRUE)
  test <- other$ref_permutation(data, spec, group, perm = plan$perm)
  near(direct$difference, test$d[key])
  near(direct$p, test$p[key], 1e-12)
  draws <- lapply(1:2, function(g) other$ref_bootstrap(data[group == g, ], spec, g = g, indeks = plan$rows[[g]])$draws)
  near(direct$p_mga, other$ref_mga(draws[[1]], draws[[2]])$tabel[key, "p2"], 1e-12)

  bounds <- matrix(limits, length(unlist(blocks)), 2, byrow = TRUE, dimnames = list(unlist(blocks), NULL))
  ipma <- ipma_analysis(pair$pooled, paste(limits, collapse = "-"))$table
  ipma <- ipma[ipma$target == "L", ]
  map <- other$ref_ipma(data, spec, bounds, "L")$konstruk[ipma$construct, ]
  near(c(ipma$importance, ipma$performance), c(map$importance, map$performance))
}

test_that("F-11 F-12 F-13 F-14: sama dengan implementasi pembanding, Mode A, kelompok timpang", {
  compare_with_reference(example_survey(150)$data, rep(1:2, c(100, 50)), c(Q = "A", I = "A", S = "A", L = "A"))
})

test_that("F-11 F-12 F-13 F-14: sama dengan implementasi pembanding, Mode B dan missing value", {
  data <- as.matrix(example_survey(160)$data)
  data[with_seed(5, sample(length(data), 100))] <- NA
  compare_with_reference(as.data.frame(data), rep(1:2, 80), c(Q = "B", I = "A", S = "A", L = "A"))
})
