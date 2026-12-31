# FR-002
two <- list(construct("A", c("a1", "a2")), construct("B", c("b1", "b2")))

test_that("FR-002: model tersusun dengan urutan kausal dan rute mediasi", {
  model <- pls_model(c(list(construct("C", "c1")), two), list(c("A", "B"), c("B", "C"), c("A", "C")))
  expect_equal(model$order, c("A", "B", "C"))
  expect_equal(model$routes, list(c("A", "B", "C")))
  expect_equal(model$exogenous, "A")
})

test_that("FR-002: kesalahan model menyebut bagian yang bermasalah", {
  expect_user_error(pls_model(two[1], list()), "dua konstruk")
  expect_user_error(pls_model(two, list(c("A", "B"), c("B", "A"))), "loop")
  expect_user_error(pls_model(two, list(c("A", "A"))), "dirinya sendiri")
  expect_user_error(pls_model(two, list(c("A", "Z"))), "tidak ada")
  expect_user_error(pls_model(two, list()), "belum terhubung")
  expect_user_error(pls_model(list(two[[1]], construct("B", character(0))), list(c("A", "B"))), "\"B\"")
  expect_user_error(pls_model(list(two[[1]], construct("B", "a1")), list(c("A", "B"))), "\"a1\"")
  expect_user_error(pls_model(list(two[[1]], two[[1]]), list()), "unik")
  expect_user_error(pls_model(list(two[[1]], construct("", "b1")), list()), "nama")
  expect_user_error(pls_model(list(two[[1]], construct("B", "b1", "lain")), list()), "Jenis")
})

test_that("FR-002: rute mediasi dihitung tanpa ditelusuri dan dibatasi", {
  dense <- function(n) {
    names <- paste0("K", seq_len(n))
    pairs <- utils::combn(names, 2, simplify = FALSE)
    pls_model(lapply(names, function(k) construct(k, paste0(k, "i"))), pairs)
  }
  model <- dense(6)
  expect_length(model$routes, count_routes(model$inner))
  expect_user_error(dense(16), "500 jalur tidak")
})
