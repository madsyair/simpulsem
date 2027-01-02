# F-11 sampai F-14: MICOM, permutation test, bootstrap MGA, dan IPMA
two_groups <- function(n = c(150, 130), slopes = c(0.1, 0.7), shift = 0.5) {
  set.seed(3)
  one <- function(size, slope, move) {
    quality <- rnorm(size) + move
    image <- 0.4 * quality + rnorm(size)
    satisfaction <- slope * quality + 0.3 * image + rnorm(size)
    loyalty <- 0.5 * satisfaction + rnorm(size)
    items <- function(v) sapply(c(0.9, 0.8, 0.8), function(l) l * v + rnorm(size, sd = 0.6))
    data <- data.frame(items(quality), items(image), items(satisfaction), items(loyalty))
    names(data) <- paste0(rep(c("QUA", "IMA", "SAT", "LOY"), each = 3), 1:3)
    data
  }
  rbind(one(n[1], slopes[1], 0), one(n[2], slopes[2], shift))
}
group_of <- function(n = c(150, 130)) list(name = "Kelas", values = rep(c("A", "B"), n), first = "A", second = "B")

test_that("F-11: statistik MICOM sama dengan cSEM pada data baku", {
  skip_if_not_installed("cSEM")
  model <- example_survey(50)$model
  data <- as.data.frame(scale(two_groups()))
  groups <- compare_groups(data, model, group_of(), list(bootstrap = 0))
  syntax <- paste("Quality =~ QUA1+QUA2+QUA3\nImage =~ IMA1+IMA2+IMA3\nSatisfaction =~ SAT1+SAT2+SAT3\nLoyalty =~ LOY1+LOY2+LOY3",
                  "Satisfaction ~ Quality+Image\nLoyalty ~ Satisfaction", sep = "\n")
  data$id <- group_of()$values
  other <- cSEM::csem(data, syntax, .id = "id", .disattenuate = FALSE, .PLS_weight_scheme_inner = "path", .tolerance = 1e-7)
  reference <- suppressWarnings(cSEM::testMICOM(other, .R = 9, .verbose = FALSE, .seed = 1))
  names <- groups$micom$construct
  expect_equal(groups$micom$c, unname(reference$Step2$Test_statistic[[1]][names]), tolerance = 1e-5)
  expect_equal(groups$micom$mean, unname(reference$Step3$Mean$Test_statistic[[1]][names]), tolerance = 1e-4)
  expect_equal(groups$micom$variance, unname(reference$Step3$Var$Test_statistic[[1]][names]), tolerance = 1e-4)
})

test_that("F-11: MICOM tidak bergantung pada satuan indikator", {
  model <- example_survey(50)$model
  data <- two_groups()
  other <- data
  other$QUA1 <- 100 * other$QUA1 + 7
  expect_equal(compare_groups(data, model, group_of(), list(bootstrap = 0))$micom,
               compare_groups(other, model, group_of(), list(bootstrap = 0))$micom)
})

test_that("F-12 F-13: perbedaan nyata ditemukan", {
  model <- example_survey(50)$model
  settings <- list(bootstrap = 300, seed = 4)
  one <- compare_groups(two_groups(), model, group_of(), settings)
  expect_lt(one$paths$p[1], 0.05)
  expect_gt(one$paths$p[3], 0.05)
  expect_equal(one$paths$difference, one$paths$first - one$paths$second)
  expect_gte(min(one$paths$p), 1 / 301)
})

test_that("F-12: kelompok yang sama jarang dinyatakan berbeda", {
  model <- example_survey(50)$model
  p <- vapply(1:60, function(seed) {
    data <- example_survey(120, seed)$data
    compare_groups(data, model, group_of(c(60, 60)), list(bootstrap = 100, seed = seed))$paths$p[1:3]
  }, numeric(3))
  # 180 uji pada taraf 5%: rerata 9; di atas 20 berpeluang di bawah 0,1%.
  expect_lte(sum(p <= 0.05), 20)
})

test_that("F-13: peluang bootstrap MGA sama dengan rumus Henseler per pasangan", {
  fit <- estimate_pls(example_survey(80)$data, example_survey(80)$model)
  a <- bootstrap_chunk(fit, 1, 40, 1)
  b <- bootstrap_chunk(fit, 2, 30, 1)
  b[, 2] <- b[, 2] - 0.1
  pairs <- outer(2 * mean(a[, 2]) - a[, 2], 2 * mean(b[, 2]) - b[, 2], ">")
  expect_equal(bootstrap_probability(a, b, fit)[1], 2 * min(mean(pairs), 1 - mean(pairs)))
  # Simetris bila kelompok ditukar, juga saat semua pasangan seri.
  expect_equal(bootstrap_probability(a, b, fit), bootstrap_probability(b, a, fit))
  a[, -1] <- 0.3
  expect_equal(bootstrap_probability(a, a, fit)[1], 1)
})

test_that("F-11: weight yang berbeda membuat jalur tidak boleh dibandingkan", {
  set_language("en")
  on.exit(set_language("id"))
  data <- two_groups(slopes = c(0.5, 0.5), shift = 0)
  set.seed(8)
  data$QUA1[151:280] <- rnorm(130)
  result <- run_analysis(data, example_survey(50)$model, list(bootstrap = 300), group = group_of())
  expect_equal(result$tables$group_micom$result[1], "not established")
  expect_equal(result$tables$group_paths$comparable[c(1, 3)], c("no", "yes"))
  expect_equal(unname(result$statuses$group_micom$c)[1], "warn")
  text <- vapply(Filter(function(f) f$stage == "groups", result$findings), function(f) f$text, "")
  expect_true(any(grepl("Do not compare the paths", text)))
})

test_that("F-11 F-10 F-09: higher-order construct dan interaksi dapat dibandingkan", {
  data <- two_groups()
  parts <- lapply(c("QUA", "IMA", "SAT", "LOY"), function(k) list(name = k, mode = "reflective", indicators = paste0(k, 1:3)))
  model <- pls_model(c(parts, list(list(name = "H", mode = "formative", components = c("QUA", "IMA")))),
                     list(c("H", "SAT"), c("SAT", "LOY"), c("H", "LOY")), list(c("SAT", "H", "LOY")))
  groups <- compare_groups(data, model, group_of(), list(bootstrap = 100))
  expect_setequal(groups$micom$construct, c("H", "SAT", "LOY", "QUA", "IMA"))
  # Skor komposit dari indikator mentah sama dengan skor bertahap.
  scores <- pooled_scores(estimate_pls(data, model))
  fit <- estimate_pls(data, model)
  expect_equal(unname(scores[, "H"]), unname(construct_scores(fit)[, "H"]))
  groups$micom$composed <- groups$micom$construct != "QUA"
  allowed <- comparable_paths(groups)
  labels <- groups$paths$parameter
  expect_equal(unname(allowed), !grepl("H", labels))
})

test_that("FR-021: pesan kelompok jelas, dan jawaban kosong tidak ikut", {
  set_language("en")
  on.exit(set_language("id"))
  example <- example_survey(60)
  group <- list(name = "Sex", values = rep(c("F", "M", NA), 20), first = "F", second = "M")
  groups <- compare_groups(example$data, example$model, group, list(bootstrap = 0))
  expect_equal(groups$others, 20)
  expect_false(groups$tested)
  data <- example$data
  data$QUA1[group$values %in% "F"] <- 3
  expect_error(compare_groups(data, example$model, group, list(bootstrap = 0)), "Group \"F\": .*QUA1", class = "simpulsem_user_error")
  group$values <- c(rep("F", 5), rep("M", 55))
  expect_error(compare_groups(example$data, example$model, group), "Group \"F\": Only 5", class = "simpulsem_user_error")
  group$second <- "F"
  expect_error(compare_groups(example$data, example$model, group), "different", class = "simpulsem_user_error")
})

test_that("FR-021: kolom teks yang berulang dikenali sebagai kelompok", {
  file <- withr::local_tempfile(lines = c("x,sex,name", "1,F,Ani", "2,M,Budi", "3,F,Cici", "4,,Dedi"))
  survey <- read_survey(file)
  expect_equal(survey$categories, list(sex = c("F", "M", "F", NA)))
})

test_that("F-14: IPMA sama dengan cSEM pada skala yang sama", {
  skip_if_not_installed("cSEM")
  example <- example_survey()
  syntax <- paste("Quality <~ QUA1+QUA2+QUA3\nImage <~ IMA1+IMA2+IMA3\nSatisfaction <~ SAT1+SAT2+SAT3\nLoyalty <~ LOY1+LOY2+LOY3",
                  "Satisfaction ~ Quality+Image\nLoyalty ~ Satisfaction", sep = "\n")
  other <- cSEM::csem(example$data, syntax, .disattenuate = FALSE, .PLS_weight_scheme_inner = "path", .PLS_modes = "modeA", .tolerance = 1e-7)
  reference <- cSEM::doIPMA(other)$Construct
  ipma <- ipma_analysis(estimate_pls(example$data, example$model), "1-7")
  for (k in seq_len(nrow(ipma$table))) {
    row <- ipma$table[k, ]
    expect_equal(row$importance, reference$Importance[row$target, row$construct], tolerance = 1e-5)
    expect_equal(row$performance, unname((reference$Performance[row$construct] - 1) / 6 * 100), tolerance = 1e-5)
  }
})

test_that("F-14: skala, weight negatif, dan model yang tidak didukung", {
  set_language("en")
  on.exit(set_language("id"))
  example <- example_survey(150)
  fit <- estimate_pls(example$data, example$model)
  expect_null(ipma_analysis(fit, "none"))
  expect_length(ipma_analysis(fit, "0-10")$own, 0)
  expect_gt(length(ipma_analysis(fit, "1-5")$own), 0)
  expect_true(all(ipma_analysis(fit, "data")$performance >= 0 & ipma_analysis(fit, "data")$performance <= 100))
  data <- example$data
  data$QUA3 <- 8 - data$QUA3
  ipma <- ipma_analysis(estimate_pls(data, example$model), "1-7")
  expect_equal(ipma$negative, "Quality")
  expect_false("Quality" %in% ipma$table$construct)
  result <- run_analysis(example$data, example$model, list(bootstrap = 0, consistent = TRUE, ipma = "1-7"))
  expect_true(any(vapply(result$findings, function(f) f$title == "IPMA is not available", NA)))
})

test_that("FR-012 FR-021: jembatan web sama dengan run_analysis() untuk kelompok", {
  skip_if_not_installed("jsonlite")
  example <- example_survey(120)
  model <- example$model
  edges <- model$index$edges
  group <- list(name = "Kelas", values = rep(c("A", "B", "C"), 40), first = "A", second = "B")
  settings <- list(bootstrap = 100, ipma = "1-7")
  started <- jsonlite::fromJSON(web_estimate(
    unlist(example$data, use.names = FALSE), names(example$data), names(example$data), model$constructs, unname(model$mode), lengths(model$indicators),
    FALSE, model$constructs[edges[, 1]], model$constructs[edges[, 2]], NA, settings, rep(c(1, 2, NaN), 40), c("Kelas", "A", "B", "Pagi", "Sore")
  ), simplifyVector = FALSE)
  expect_length(started$value$jobs, 4)
  for (job in 1:4) web_store(job, web_job(job))
  web_result()
  shown <- jsonlite::fromJSON(web_present(), simplifyVector = FALSE)$value
  direct <- run_analysis(example$data, model, settings, group = group)
  tables <- stats::setNames(shown$tables, vapply(shown$tables, function(t) t$key, ""))
  expect_equal(unlist(tables$group_paths$values[[5]]), direct$tables$group_paths$difference)
  expect_equal(unlist(tables$group_paths$values[[8]]), direct$tables$group_paths$p)
  expect_equal(unlist(tables$group_paths$labels[3:4]), c("Pagi", "Sore"))
  expect_equal(unlist(tables$ipma$values[[3]]), direct$tables$ipma$importance)
  # R script yang di-download menghitung perbandingan yang sama.
  file <- withr::local_tempfile(fileext = ".csv")
  utils::write.csv(cbind(example$data, Kelas = group$values), file, row.names = FALSE)
  code <- sub("read_survey(\"data.csv\")$data", "utils::read.csv(file, check.names = FALSE)", shown$script, fixed = TRUE)
  code <- grep("^library|^# |crosscheck|set_language", strsplit(code, "\n")[[1]], value = TRUE, invert = TRUE)
  scope <- new.env(parent = environment(run_analysis))
  scope$file <- file
  eval(parse(text = sub("cores = max.*- 1\\)", "cores = 1", code)), scope)
  expect_equal(scope$result$tables$group_paths, direct$tables$group_paths)
})

test_that("FR-021: kelompok angka besar sama di aplikasi dan di R, dan kelompok kosong punya pesan sendiri", {
  set_language("en")
  on.exit(set_language("id"))
  example <- example_survey(60)
  group <- list(name = "Code", values = rep(c(100000, 200000.5), 30), first = "100000", second = "200000.5")
  expect_equal(compare_groups(example$data, example$model, group, list(bootstrap = 0))$size, c(30, 30))
  group$second <- "3"
  expect_error(compare_groups(example$data, example$model, group), "No respondents in group: \"3\"", class = "simpulsem_user_error")
  result <- run_analysis(example$data, example$model, list(bootstrap = 0), group = group)
  found <- Filter(function(f) f$stage == "groups", result$findings)
  expect_match(found[[1]]$text, "No respondents")
  expect_false("group_paths" %in% names(result$tables))
  expect_equal(nrow(result$tables$paths), 3)
})

test_that("F-11: blok formatif yang berbalik arah antarkelompok tidak dinyatakan setara", {
  set_language("en")
  on.exit(set_language("id"))
  set.seed(2)
  half <- function(sign) {
    a <- rnorm(200)
    b <- rnorm(200)
    data.frame(a, b = -b, y = sign * (a + b) + rnorm(200))
  }
  data <- rbind(half(1), half(-1))
  model <- pls_model(list(list(name = "F", mode = "formative", indicators = c("a", "b")), list(name = "Y", mode = "reflective", indicators = "y")), list(c("F", "Y")))
  result <- run_analysis(data, model, list(bootstrap = 200), group = group_of(c(200, 200)))
  expect_equal(result$tables$group_micom$result[1], "direction unstable")
  expect_equal(result$tables$group_paths$comparable, "no")
  titles <- vapply(result$findings, function(f) f$title, "")
  expect_false(any(grepl("measurement invariance$", titles)))
})

test_that("FR-010: kalimat temuan tidak pernah kehilangan angka, di kedua bahasa", {
  on.exit(set_language("id"))
  example <- example_survey(90)
  group <- list(name = "Kelas", values = rep(c("A", "B", "B"), 30), first = "A", second = "B")
  for (language in c("en", "id")) {
    set_language(language)
    expect_no_warning(result <- run_analysis(example$data, example$model, list(bootstrap = 200, ipma = "1-5"), group = group))
    text <- vapply(result$findings, function(f) f$text, "")
    expect_false(any(grepl("%[sd]|  ", text)))
  }
  expect_true(any(grepl("mendeteksi jalur sekitar 0,", text)))
})

test_that("F-14: salah ketik menahan IPMA, dan hubungan negatif bukan prioritas", {
  set_language("en")
  on.exit(set_language("id"))
  example <- example_survey(200)
  data <- example$data
  data$QUA1[3] <- 55
  ipma <- ipma_analysis(estimate_pls(data, example$model), "1-7")
  expect_equal(ipma$strays, "QUA1")
  result <- run_analysis(data, example$model, list(bootstrap = 0, ipma = "1-7"))
  expect_true("IPMA is not shown" %in% vapply(result$findings, function(f) f$title, ""))
  expect_null(result$tables$ipma$target)
  table <- data.frame(target = "Y", construct = c("A", "B"), importance = c(-0.1, -0.5), performance = c(40, 60))
  expect_match(ipma_priorities(table), "^No construct")
  table$importance <- c(0.5, 0.1)
  expect_match(ipma_priorities(table), "\"A\" \\(for \"Y\"\\)")
  unsure <- list(tables = list(total = data.frame(parameter = c("A -> Y", "B -> Y"), lower = c(-0.1, 0.1), upper = c(0.9, 0.2))))
  expect_match(ipma_priorities(table, unsure), "^No construct")
})

test_that("F-12: permutasi yang dibuang dan bootstrap kelompok yang gagal dilaporkan", {
  groups <- list(dropped = 30, samples = 100, labels = c("A", "B"), bootstraps = list(NULL, list(failed = 0, inadmissible = 0, samples = 100, flips = c(Q = 0))))
  found <- judge_dropped(groups)
  expect_equal(vapply(found, function(f) f$status, ""), c("warn", "warn"))
  expect_match(found[[1]]$text, "30 dari 100")
})

test_that("AL-1: bootstrap yang sering gagal atau berbalik arah di satu kelompok diberitahukan", {
  set_language("en")
  on.exit(set_language("id"))
  stable <- list(failed = 0, inadmissible = 0, samples = 300, flips = c(Q = 0))
  shaky <- list(failed = 40, inadmissible = 2, samples = 300, flips = c(Q = 0.17))
  judge <- function(...) judge_group_bootstraps(list(labels = c("A", "B"), bootstraps = list(...)))
  expect_length(judge(stable, stable), 0)
  expect_length(judge(stable, NULL), 0)
  text <- judge(stable, shaky)[[1]]$text
  expect_match(text, "in \"B\", 14% of the samples were dropped", fixed = TRUE)
  expect_match(text, "scores of \"Q\" often change direction", fixed = TRUE)
  expect_no_match(text, "\"A\"", fixed = TRUE)
})

test_that("AL-3, AL-4, AL-5: seri, taraf 0,9, dan dua ekor", {
  expect_identical(0.1 <= risk(0.9), TRUE)
  expect_equal(symmetric_p(c(rep(0, 9), 0.5 - 1e-7), 0.5), 2 / 11)
  skewed <- c(seq(-0.1, 0, length.out = 50), seq(0, 1, length.out = 49))
  expect_equal(tail_p(skewed, -0.11), 2 / 100)
  expect_gt(symmetric_p(skewed, -0.11), 0.4)
  expect_equal(tail_p(rep(0, 9), 0), 1)
})

test_that("AL-6: tepat 5% jawaban di luar skala tetap dianggap salah ketik", {
  x <- cbind(a = c(rep(1:5, 4)[-1], 55), b = rep(1:5, 4))
  expect_identical(ipma_ranges(x, "1-5")$strays, "a")
})

test_that("F-13: perbedaan yang hanya ditemukan bootstrap MGA disebutkan sebagai belum terbukti", {
  groups <- list(level = 0.95, labels = c("A", "B"), micom = data.frame(construct = c("X", "Y"), composed = TRUE, reversed = FALSE),
                 paths = data.frame(parameter = "X -> Y", kind = "paths", first = 0.5, second = 0.3, difference = 0.2, p = 0.06, p_mga = 0.04))
  local_mocked_bindings(comparable_paths = function(groups) TRUE, .package = "simpulsem")
  expect_match(judge_differences(groups)[[1]]$text, "Hanya bootstrap MGA yang menemukan perbedaan pada \"X -> Y\"", fixed = TRUE)
  groups$paths$p_mga <- NA
  expect_no_match(judge_differences(groups)[[1]]$text, "Hanya bootstrap MGA", fixed = TRUE)
})

test_that("OU-1: jalur yang berlawanan arah disebut walau model gabungannya tampak buruk", {
  n <- 200
  data <- with_seed(3, {
    one <- function(beta) {
      x <- rnorm(n)
      y <- beta * x + sqrt(1 - beta^2) * rnorm(n)
      item <- function(f) 0.85 * f + sqrt(1 - 0.85^2) * rnorm(n)
      data.frame(x1 = item(x), x2 = item(x), x3 = item(x), y1 = item(y), y2 = item(y), y3 = item(y))
    }
    rbind(one(0.6), one(-0.6))
  })
  model <- pls_model(list(construct("X", paste0("x", 1:3)), construct("Y", paste0("y", 1:3))), list(c("X", "Y")))
  result <- run_analysis(data, model, list(bootstrap = 200), group = list(name = "g", values = rep(1:2, each = n), first = 1, second = 2))
  titles <- vapply(Filter(function(f) f$stage == "groups", result$findings), function(f) f$title, "")
  expect_true(any(titles %in% c("Jalur yang berbeda antarkelompok", "Arah sebagian konstruk tidak stabil antarkelompok")))
  expect_false("Selisih jalur tidak ditafsirkan" %in% titles)
})

test_that("OU-1: penahanan selisih jalur selalu dijelaskan", {
  text <- judge_held(list(labels = c("A", "B"), sound = c(TRUE, FALSE)))[[1]]$text
  expect_match(text, "di \"B\"", fixed = TRUE)
})

test_that("OU-2: uji MICOM yang kurang peka diberi peringatan", {
  micom <- data.frame(construct = c("X", "Y", "Z"), c_limit = c(0.5, 0.99, NA), composed = TRUE, reversed = FALSE)
  expect_match(judge_weak_test(list(micom = micom))[[1]]$text, "masih lolos: \"X\" 0,50.", fixed = TRUE)
  expect_length(judge_weak_test(list(micom = micom[2:3, ])), 0)
})

test_that("OU-3: pesan kelompok yang gagal mengikuti bahasa", {
  on.exit(set_language("id"))
  example <- example_survey(60)
  example$data$QUA1[31:60] <- 3
  group <- list(name = "g", values = rep(c("A", "B"), each = 30), first = "A", second = "B")
  failed <- in_both_languages(function() compare_groups(example$data, example$model, group))$failed
  expect_match(failed$en, "Group \"B\": All respondents", fixed = TRUE)
  expect_match(failed$id, "Kelompok \"B\": Semua responden", fixed = TRUE)
  expect_identical(current_language(), "id")
})

test_that("P2-1: gabungan yang tidak layak tidak menyembunyikan temuan kelompok", {
  groups <- list(name = "g", labels = c("A", "B"), size = c(200, 200), others = 0, level = 0.95,
                 samples = 500, usable = TRUE, pooled_usable = FALSE, tested = FALSE, too_few = FALSE)
  titles <- vapply(judge_groups(list(groups = groups)), function(f) f$title, "")
  expect_true("Kedua kelompok tidak dapat diuji" %in% titles)
  fit <- example_fit()
  fit$converged <- FALSE
  found <- interpret_pls(fit, extras = list(groups = c(groups, list(fits = list(example_fit(), example_fit()), bootstraps = list(NULL, NULL)))))
  expect_setequal(vapply(found, function(f) f$stage, ""), c("solution", "groups"))
})

test_that("P2-2: taraf uji yang tidak mungkin dicapai tidak dinyatakan lolos", {
  example <- example_survey(80)
  group <- list(name = "g", values = rep(1:2, 40), first = 1, second = 2)
  result <- compare_groups(example$data, example$model, group, list(bootstrap = 100, level = 0.99))
  expect_true(result$too_few)
  expect_true(all(is.na(result$micom$equal)))
  expect_match(judge_groups(list(groups = result))[[2]]$text, "paling sedikit 200")
})

test_that("P2-4: interval kelompok yang berhasil tetap tampil bila kelompok lain gagal", {
  example <- example_survey(80)
  group <- list(name = "g", values = rep(1:2, 40), first = 1, second = 2)
  result <- compare_groups(example$data, example$model, group, list(bootstrap = 100))
  result$bootstraps[2] <- list(NULL)
  table <- groups_data(list(groups = result))$group_estimates
  expect_false(anyNA(table$lower[table$group == "1"]))
  expect_true(all(is.na(table$lower[table$group == "2"])))
})
