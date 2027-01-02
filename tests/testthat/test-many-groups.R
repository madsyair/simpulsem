# F-27: tiga kelompok atau lebih.
three_groups <- function(n = c(70, 60, 50), change = 0, seed = 5) {
  withr::with_seed(seed, {
    parts <- lapply(seq_along(n), function(g) {
      x <- matrix(stats::rnorm(2 * n[g]), n[g])
      slope <- c(0.5 + (g == 3) * change, 0.3)
      y <- x %*% slope + stats::rnorm(n[g], sd = 0.7)
      items <- cbind(x[, c(1, 1, 1, 2, 2, 2)], y[, c(1, 1, 1)])
      as.data.frame(items + stats::rnorm(length(items), sd = 0.5))
    })
  })
  data <- do.call(rbind, parts)
  names(data) <- c(paste0("x", 1:3), paste0("z", 1:3), paste0("y", 1:3))
  model <- pls_model(list(construct("X", paste0("x", 1:3)), construct("Z", paste0("z", 1:3)), construct("Y", paste0("y", 1:3))), list(c("X", "Y"), c("Z", "Y")))
  list(data = data, model = model, group = list(name = "Kelas", values = rep(LETTERS[seq_along(n)], n), groups = LETTERS[seq_along(n)]))
}
two_of <- function(case, names) list(name = "Kelas", values = case$group$values, first = names[1], second = names[2])

test_that("F-27: setiap pasangan sama persis dengan perbandingan dua kelompok biasa", {
  case <- three_groups()
  settings <- list(bootstrap = 200, seed = 4)
  many <- compare_groups(case$data, case$model, case$group, settings)
  expect_identical(vapply(many$pairs, pair_name, ""), c("A \u2013 B", "A \u2013 C", "B \u2013 C"))
  for (pair in many$pairs) {
    single <- compare_groups(case$data, case$model, two_of(case, pair$labels), settings)
    expect_equal(pair$micom, single$micom)
    keep <- setdiff(names(single$paths), "p_mga")
    expect_equal(pair$paths[keep], single$paths[keep])
  }
  expect_equal(many$pairs[[1]]$paths$p_mga, compare_groups(case$data, case$model, two_of(case, c("A", "B")), settings)$paths$p_mga)
})

test_that("F-27: dua kelompok lewat `groups` sama dengan `first` dan `second`", {
  case <- three_groups()
  two <- c(case$group[c("name", "values")], list(groups = c("A", "C")))
  settings <- list(bootstrap = 100)
  expect_equal(compare_groups(case$data, case$model, two, settings), compare_groups(case$data, case$model, two_of(case, c("A", "C")), settings))
})

test_that("F-27: koreksi Holm per jalur sama dengan p.adjust() dan contoh terbitnya", {
  case <- three_groups()
  many <- compare_groups(case$data, case$model, case$group, list(bootstrap = 200))
  raw <- sapply(many$pairs, function(pair) pair$paths$p)
  holm <- sapply(many$pairs, function(pair) pair$paths$p_holm)
  expect_equal(holm, t(apply(raw, 1, p.adjust, "holm")))
  expect_true(all(holm >= raw & holm <= 1))
  expect_equal(p.adjust(c(0.01, 0.04, 0.03, 0.005), "holm"), c(0.03, 0.06, 0.06, 0.02))
})

test_that("F-27: uji menyeluruh sama dengan hitungan tangan", {
  size <- c(50, 30, 20)
  values <- cbind(c(0.2, 0.5, 0.4), c(0.3, 0.3, 0.3))
  centre <- sum(size * values[, 1]) / 100
  expect_equal(group_spread(values, size), c(sqrt(sum(size * (values[, 1] - centre)^2) / 100), 0))
  # Dua kelompok: sebanding dengan nilai mutlak selisihnya, jadi p-nya sama dengan uji pasangan.
  expect_equal(group_spread(cbind(c(0.7, 0.2)), c(60, 40)), sqrt(0.6 * 0.4) * 0.5)
  case <- three_groups()
  many <- compare_groups(case$data, case$model, case$group, list(bootstrap = 100, seed = 8))
  set <- group_set(case$data, case$model, complete_settings(list()), case$group)
  paths <- function(rows) unlist(parameter_values(estimate_pls(case$data[rows, ], case$model))[c("paths", "specific")], use.names = FALSE)
  member <- rep(1:3, c(70, 60, 50))
  spread <- function(member) group_spread(t(sapply(1:3, function(g) paths(member == g))), c(70, 60, 50))
  draws <- matrix(NA_real_, 100, 2)
  with_stream(8, 1 + STREAM_GAP * MANY_STREAMS, for (b in 1:100) draws[b, ] <- spread(member[sample.int(180)]))
  expect_equal(many$omnibus$p, unname(colMeans(rbind(TRUE, draws >= rep(spread(member), each = 100) - 1e-6))))
  expect_equal(many$omnibus$low, unname(apply(sapply(1:3, function(g) paths(member == g)), 1, min)))
})

test_that("F-27: urutan kelompok tidak mengubah jarak, dan kelompok yang sama tidak berbeda", {
  case <- three_groups()
  turned <- case$group
  turned$groups <- c("C", "A", "B")
  spread <- function(group) {
    set <- group_set(case$data, case$model, complete_settings(list()), group)
    spread_of_fits(set$fits, set$size)
  }
  expect_equal(spread(case$group), spread(turned), tolerance = 1e-6)
  copy <- list(data = case$data[rep(1:70, 3), ], group = list(name = "g", values = rep(c("A", "B", "C"), each = 70), groups = c("A", "B", "C")))
  same <- compare_groups(copy$data, case$model, copy$group, list(bootstrap = 100))
  expect_equal(same$omnibus$p, c(1, 1))
})

test_that("F-27: perbedaan satu kelompok ditemukan dan dijelaskan, berapa pun intinya", {
  case <- three_groups(c(120, 110, 100), change = -1)
  result <- run_analysis(case$data, case$model, list(bootstrap = 300), group = case$group)
  text <- paste(vapply(result$findings, function(f) f$text, ""), collapse = " ")
  expect_match(text, "\"X -> Y\" \\(\"A \u2013 C\", \"B \u2013 C\"\\)")
  expect_lt(result$tables$group_omnibus$p[1], 0.01)
  expect_equal(result$tables$group_omnibus$low_group[1], "C")
  expect_equal(nrow(result$tables$group_paths), 6)
  expect_equal(result$tables$group_paths$parameter, rep(c("X -> Y", "Z -> Y"), each = 3))
  expect_equal(nrow(result$tables$group_estimates), 6)
  both <- compare_groups(case$data, case$model, case$group, list(bootstrap = 300), cores = 2)
  expect_equal(both$omnibus$p[1], result$tables$group_omnibus$p[1])
  # Status MICOM harus menempel di baris yang benar.
  micom <- result$tables$group_micom
  expect_equal(result$statuses$group_micom$c == "warn", micom$result == "tidak terpenuhi" | (micom$c_p <= 0.05) %in% TRUE)
})

test_that("F-27: kelompok yang terlalu kecil, ganda, atau terlalu banyak ditolak dengan alasannya", {
  case <- three_groups(c(60, 60, 6))
  expect_user_error(compare_groups(case$data, case$model, case$group), "Kelompok \"C\": Hanya 6 responden")
  case$group$groups <- c("A", "B", "B")
  expect_user_error(compare_groups(case$data, case$model, case$group), "berbeda-beda")
  case$group$groups <- LETTERS[1:6]
  expect_user_error(compare_groups(case$data, case$model, case$group), "paling banyak 5")
  result <- run_analysis(three_groups()$data, case$model, list(bootstrap = 0), group = three_groups()$group)
  expect_match(paste(vapply(result$findings, function(f) f$title, ""), collapse = " "), "Selisihnya belum diuji")
  expect_true(all(is.na(result$tables$group_omnibus$p)))
})

test_that("FR-044: jembatan web sama dengan run_analysis(), dan skripnya dapat diulang", {
  skip_if_not_installed("jsonlite")
  read <- function(json) jsonlite::fromJSON(json, simplifyVector = FALSE)
  case <- three_groups()
  settings <- list(bootstrap = 100)
  edges <- case$model$index$edges
  started <- read(web_estimate(
    unlist(case$data, use.names = FALSE), names(case$data), case$model$item, case$model$constructs, unname(case$model$mode), lengths(case$model$indicators), FALSE,
    case$model$constructs[edges[, 1]], case$model$constructs[edges[, 2]], NA, settings,
    member = match(case$group$values, LETTERS), group = c("Kelas", "A", "B", "C", "Satu", "Dua", "Tiga")
  ))
  for (job in seq_along(started$value$jobs)) web_store(job, web_job(job))
  web_result()
  shown <- read(web_present("data <- three_groups()$data; data$Kelas <- three_groups()$group$values"))$value
  direct <- run_analysis(case$data, case$model, settings, group = case$group)
  table <- function(key) Filter(function(t) t$key == key, shown$tables)[[1]]
  expect_equal(unlist(table("group_omnibus")$values[[7]]), direct$tables$group_omnibus$p, tolerance = 1e-12)
  expect_equal(unlist(table("group_omnibus")$values[[3]])[1] %in% c("Satu", "Dua", "Tiga"), TRUE)
  expect_match(shown$script, "groups = c(\"A\", \"B\", \"C\")", fixed = TRUE)
  expect_length(shown$groups$labels, 3)
})

test_that("F-27: kalimat temuan lengkap dalam kedua bahasa", {
  case <- three_groups(c(40, 40, 25))
  for (language in c("en", "id")) {
    withr::defer(set_language("id"))
    set_language(language)
    text <- unlist(lapply(run_analysis(case$data, case$model, list(bootstrap = 100), group = case$group)$findings, function(f) c(f$title, f$text)))
    expect_false(any(grepl("NA|NULL|%[sd]", text)))
  }
})

test_that("F-27: permutasi yang terlalu sedikit untuk koreksi Holm diperingatkan", {
  set <- list(pairs = vector("list", 6), tested = TRUE, samples = 100, level = .95)
  expect_match(judge_holm_resolution(set)[[1]]$text, "paling sedikit 120")
  expect_length(judge_holm_resolution(utils::modifyList(set, list(samples = 500))), 0)
  # 120 permutasi cukup, kecuali bila sebagian dibuang.
  set$samples <- 120
  expect_length(judge_holm_resolution(set), 0)
  set$pairs <- rep(list(list(dropped = 5)), 6)
  expect_match(judge_holm_resolution(set)[[1]]$text, "115 permutasi yang layak")
})
