# FR-012 FR-013 NFR-002 NFR-003
fake_request <- function(method, path, body = "", token = "rahasia", ...) {
  list(REQUEST_METHOD = method, PATH_INFO = path, HTTP_X_JALURPLS_TOKEN = token,
       rook.input = list(read = function() charToRaw(body)), ...)
}

send <- function(..., queue = new_job_queue(launcher = fake_launcher)) {
  response <- handle_request(fake_request(...), queue, "rahasia", system.file("app", package = "jalurpls"))
  response$json <- tryCatch(jsonlite::fromJSON(response$body, simplifyVector = FALSE), error = function(e) NULL)
  response
}

# Pekerja tiruan: hidup sampai `alive` diubah.
fake_worker <- function(outcome = list(result = "selesai")) {
  worker <- new.env()
  worker$alive <- TRUE
  worker$killed <- FALSE
  worker$is_alive <- function() worker$alive
  worker$get_result <- function() if (inherits(outcome, "error")) stop(outcome) else outcome
  worker$kill <- function() {
    worker$killed <- TRUE
    worker$alive <- FALSE
  }
  worker
}
fake_launcher <- function(request, progress_file) fake_worker()

request_body <- function(example, settings = list(bootstrap = 100)) {
  jsonlite::toJSON(list(data = as.list(example$data), model = model_json(example$model), settings = settings),
                   auto_unbox = TRUE, digits = NA)
}

test_that("NFR-002: permintaan tanpa token ditolak", {
  expect_equal(send("GET", "/api/example", token = "salah")$status, 403L)
  expect_equal(send("GET", "/api/example", token = NULL)$status, 403L)
  expect_equal(send("GET", "/api/example")$status, 200L)
  expect_equal(send("GET", "/health", token = NULL)$json$status, "ok")
})

test_that("FR-012: halaman memuat token dan tajuk keamanan", {
  page <- send("GET", "/", token = NULL)
  expect_match(page$body, "content=\"rahasia\"")
  expect_match(page$headers[["Content-Security-Policy"]], "default-src 'none'", fixed = TRUE)
})

test_that("FR-012: impor CSV dan galat pengguna sampai sebagai pesan", {
  good <- send("POST", "/api/import", "x,y\n1,2\n3,-9", HTTP_X_MISSING_CODES = "-9")
  expect_equal(good$json$data$y, list(2L, NULL))
  bad <- send("POST", "/api/import", "x")
  expect_equal(bad$status, 422L)
  expect_match(bad$json$error, "baris data")
  expect_equal(send("POST", "/api/jobs", "bukan json")$status, 422L)
  expect_equal(send("GET", "/api/lain")$status, 404L)
})

test_that("FR-012: pekerja sungguhan mengembalikan hasil", {
  example <- example_survey(60)
  request <- parse_json(charToRaw(request_body(example)))
  progress <- withr::local_tempfile()
  outcome <- run_request(request, progress)
  direct <- run_analysis(example$data, example$model, list(bootstrap = 100))
  expect_equal(outcome$result$tables$paths, direct$tables$paths)
  expect_equal(read_progress(progress)$share, 0.98)
  request$model$paths <- list()
  expect_match(run_request(request, progress)$error, "belum terhubung")
  request$data$KUA1 <- request$data$KUA1[-1]
  request$model <- model_json(example$model)
  expect_match(run_request(request, progress)$error, "Panjang kolom")
})

test_that("NFR-003: antrean membatasi pekerja dan memulai yang menunggu", {
  workers <- list()
  queue <- new_job_queue(1, function(request, file) {
    workers[[length(workers) + 1]] <<- fake_worker()
    workers[[length(workers)]]
  })
  ids <- vapply(1:3, function(i) submit_job(queue, i), "")
  expect_equal(job_state(queue, ids[1])$status, "running")
  expect_equal(job_state(queue, ids[3])$ahead, 1)
  workers[[1]]$alive <- FALSE
  advance_queue(queue)
  expect_equal(job_state(queue, ids[1])$result, "selesai")
  expect_equal(job_state(queue, ids[2])$status, "running")
  cancel_job(queue, ids[2])
  expect_true(workers[[2]]$killed)
  expect_equal(job_state(queue, ids[3])$status, "running")
})

test_that("NFR-003: pekerjaan terlalu lama dihentikan dan hasil lama dihapus", {
  queue <- new_job_queue(1, fake_launcher)
  id <- submit_job(queue, 1)
  later <- Sys.time() + JOB_TIMEOUT_SECONDS + 1
  advance_queue(queue, later)
  expect_match(job_state(queue, id)$error, "15 menit")
  advance_queue(queue, later + JOB_KEEP_SECONDS + 1)
  expect_null(job_state(queue, id))
})

test_that("NFR-002: galat program tidak membocorkan rincian", {
  queue <- new_job_queue(1, function(request, file) fake_worker(simpleError("/rahasia/berkas")))
  id <- submit_job(queue, 1)
  queue$jobs[[id]]$process$alive <- FALSE
  suppressMessages(advance_queue(queue))
  expect_no_match(job_state(queue, id)$error, "rahasia")
  expect_match(job_state(queue, id)$error, "galat pada program")
})

test_that("NFR-003: antrean penuh dan unggahan besar ditolak", {
  queue <- new_job_queue(1, fake_launcher)
  for (i in seq_len(MAX_QUEUE)) submit_job(queue, i)
  expect_user_error(submit_job(queue, 1), "penuh")
  stop_queue(queue)
  expect_length(queue$jobs, 0)
  handlers <- app_handlers(queue, "rahasia")
  expect_null(handlers$onHeaders(list(HTTP_CONTENT_LENGTH = "10")))
  expect_equal(handlers$onHeaders(list(HTTP_CONTENT_LENGTH = "999999999"))$status, 413L)
})

test_that("FR-013: aplikasi desktop berhenti setelah jendela terakhir ditutup", {
  windows <- new_window_counter(8)
  expect_false(windows$all_closed(Sys.time() + 100))
  windows$opened()
  windows$closed()
  expect_false(windows$all_closed())
  expect_true(windows$all_closed(Sys.time() + 9))
  windows$opened()
  expect_false(windows$all_closed(Sys.time() + 9))
})

test_that("FR-013: peramban dicari di lokasi setiap sistem operasi", {
  withr::local_envvar(ProgramFiles = "C:/Program Files", LOCALAPPDATA = "")
  windows <- browser_candidates("Windows")
  expect_true("C:/Program Files/Google/Chrome/Application/chrome.exe" %in% windows)
  expect_true(any(grepl("Microsoft Edge", browser_candidates("Darwin"))))
  expect_null(find_browser(c("", "/tidak/ada")))
  here <- withr::local_tempfile(lines = "")
  expect_equal(find_browser(c("/tidak/ada", here)), here)
})
