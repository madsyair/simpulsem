# Arsitektur engine: setiap berkas hanya boleh memakai lapisannya sendiri atau
# lapisan di bawahnya, dan tidak ada dua berkas yang saling bergantung (ADR-008).
LAYERS <- list(
  c("utils", "language", "thresholds"),
  c("data", "prepare", "model", "parameters", "settings", "example"),
  c("algorithm", "consistent", "estimate", "quality", "bootstrap", "groups", "many-groups", "predict", "ipma", "assumptions", "method", "methods", "method-pls",
    "nca", "copula", "redundancy", "extras", "compare"),
  "modules",
  "module-*",
  c("registry", "interpret", "answers", "analysis", "report", "crosscheck"),
  "webapp"
)

engine_links <- function(files) {
  used_by <- function(e) {
    if (is.call(e) && identical(e[[1]], as.name("<-"))) e <- e[[3]]
    # Nama fungsi sebagai teks, misalnya do.call("run_analysis", ...), ikut dihitung.
    texts <- unlist(rapply(list(utils::getParseData(parse(text = deparse(e), keep.source = TRUE))), function(x) x, how = "list"))
    texts <- gsub("^[\"']|[\"']$", "", grep("^[\"']", texts, value = TRUE))
    called <- if (is.call(e) && identical(e[[1]], as.name("function"))) codetools::findGlobals(eval(e)) else all.names(e)
    indirect <- any(c("do.call", "get", "match.fun", "getFromNamespace") %in% called)
    c(called, if (indirect) texts else grep("_", texts, value = TRUE))
  }
  code <- lapply(files, function(file) as.list(parse(file, keep.source = FALSE)))
  names(code) <- sub("\\.R$", "", basename(files))
  defined <- lapply(code, function(x) unlist(lapply(x, function(e) if (is.call(e) && identical(e[[1]], as.name("<-"))) as.character(e[[2]]))))
  owner <- stats::setNames(rep(names(code), lengths(defined)), unlist(defined))
  do.call(rbind, Map(function(x, from) {
    names <- intersect(unlist(lapply(x, used_by)), names(owner))
    data.frame(from = rep(from, length(names)), to = unname(owner[names]), name = names)
  }, code, names(code)))
}

test_that("FR-020: lapisan engine hanya bergantung ke bawah dan tanpa putaran", {
  folder <- test_path("../../R")
  skip_if_not(file.exists(file.path(folder, "webapp.R")), "Kode sumber tidak ikut dalam paket terpasang")
  files <- list.files(folder, "\\.R$", full.names = TRUE)
  names <- sub("\\.R$", "", basename(files))
  layer <- vapply(names, function(name) which(vapply(LAYERS, function(l) sub("^module-.*", "module-*", name) %in% l, NA))[1], 0L)
  expect_identical(names[is.na(layer)], character(0))
  links <- engine_links(files)
  links <- links[links$from != links$to, ]
  upward <- links[layer[links$from] < layer[links$to], ]
  expect_identical(sprintf("%s -> %s: %s", upward$from, upward$to, upward$name), character(0))
  module <- startsWith(links$from, "module-") & startsWith(links$to, "module-")
  expect_identical(sprintf("%s -> %s: %s", links$from, links$to, links$name)[module], character(0))
  source <- unlist(lapply(files, function(file) sub("#.*", "", readLines(file))))
  expect_identical(grep("simpulsem::", source, value = TRUE), character(0))
  # Membuang berulang-ulang berkas yang tidak memakai berkas lain; sisanya putaran.
  left <- names
  repeat {
    free <- setdiff(left, links$from[links$to %in% left])
    if (!length(free)) break
    left <- setdiff(left, free)
  }
  expect_identical(left, character(0))
})
