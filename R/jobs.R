# Antrean perhitungan. Setiap analisis berjalan di proses R tersendiri agar
# server tetap menjawab pengguna lain. Hasil hanya disimpan di memori dan
# dihapus setelah masa simpannya habis.
JOB_TIMEOUT_SECONDS <- 15 * 60
JOB_KEEP_SECONDS <- 15 * 60
MAX_QUEUE <- 50

new_job_queue <- function(workers = max(1, parallel_cores() - 1), launcher = launch_worker) {
  queue <- new.env(parent = emptyenv())
  queue$jobs <- list()
  queue$workers <- workers
  queue$launcher <- launcher
  queue
}

parallel_cores <- function() {
  cores <- parallel::detectCores()
  if (is.na(cores)) 1 else cores
}

launch_worker <- function(request, progress_file) {
  callr::r_bg(
    function(request, progress_file) {
      run <- get("run_request", envir = asNamespace("jalurpls"))
      run(request, progress_file)
    },
    args = list(request = request, progress_file = progress_file),
    supervise = TRUE, stderr = "|"
  )
}

submit_job <- function(queue, request) {
  waiting <- sum(vapply(queue$jobs, function(j) j$status %in% c("waiting", "running"), NA))
  if (waiting >= MAX_QUEUE) stop_user("Server sedang penuh. Coba lagi beberapa menit lagi.")
  id <- random_token()
  queue$jobs[[id]] <- list(
    status = "waiting", request = request, created = Sys.time(),
    progress_file = tempfile("jalurpls-progress-")
  )
  advance_queue(queue)
  id
}

# Memajukan antrean: menutup pekerjaan selesai, lalu memulai yang menunggu.
advance_queue <- function(queue, now = Sys.time()) {
  for (id in names(queue$jobs)) queue$jobs[[id]] <- update_job(queue$jobs[[id]], now)
  expired <- vapply(queue$jobs, function(j) {
    !is.null(j$finished) && as.numeric(difftime(now, j$finished, units = "secs")) > JOB_KEEP_SECONDS
  }, NA)
  queue$jobs <- queue$jobs[!expired]
  running <- sum(vapply(queue$jobs, function(j) j$status == "running", NA))
  for (id in names(queue$jobs)) {
    if (running >= queue$workers) break
    if (queue$jobs[[id]]$status != "waiting") next
    job <- queue$jobs[[id]]
    job$process <- queue$launcher(job$request, job$progress_file)
    job$request <- NULL
    job$status <- "running"
    job$started <- now
    queue$jobs[[id]] <- job
    running <- running + 1
  }
  invisible(queue)
}

update_job <- function(job, now) {
  if (job$status != "running") return(job)
  if (job$process$is_alive()) {
    if (as.numeric(difftime(now, job$started, units = "secs")) > JOB_TIMEOUT_SECONDS) {
      job$process$kill()
      return(finish_job(job, now, error = "Perhitungan dihentikan karena melebihi 15 menit."))
    }
    return(job)
  }
  outcome <- tryCatch(job$process$get_result(), error = function(e) e)
  if (inherits(outcome, "error")) {
    message("Galat pekerjaan: ", conditionMessage(outcome))
    return(finish_job(job, now, error = "Terjadi galat pada program. Laporkan kepada pengelola aplikasi."))
  }
  finish_job(job, now, result = outcome$result, error = outcome$error)
}

finish_job <- function(job, now, result = NULL, error = NULL) {
  unlink(job$progress_file)
  list(status = if (is.null(error)) "done" else "failed", result = result, error = error,
       created = job$created, finished = now)
}

job_state <- function(queue, id) {
  job <- queue$jobs[[id]]
  if (is.null(job)) return(NULL)
  state <- list(status = job$status, error = job$error, result = job$result)
  if (job$status == "running") state$progress <- read_progress(job$progress_file)
  if (job$status == "waiting") {
    statuses <- vapply(queue$jobs, function(j) j$status, "")
    state$ahead <- sum(statuses[seq_len(match(id, names(queue$jobs)) - 1)] == "waiting")
  }
  state
}

cancel_job <- function(queue, id) {
  job <- queue$jobs[[id]]
  if (identical(job$status, "running")) job$process$kill()
  queue$jobs[[id]] <- NULL
  advance_queue(queue)
}

stop_queue <- function(queue) {
  for (job in queue$jobs) if (job$status == "running") job$process$kill()
  queue$jobs <- list()
}

read_progress <- function(file) {
  line <- tryCatch(suppressWarnings(readLines(file, n = 1)), error = function(e) character(0))
  parts <- strsplit(line, "|", fixed = TRUE)
  if (!length(parts) || length(parts[[1]]) != 2) return(list(share = 0, stage = "Memulai"))
  list(share = as.numeric(parts[[1]][1]), stage = parts[[1]][2])
}

write_progress <- function(file) {
  force(file)
  function(share, stage) writeLines(paste0(round(share, 3), "|", stage), file)
}

random_token <- function() paste(as.character(openssl::rand_bytes(16)), collapse = "")

# Dijalankan di proses pekerja. Galat pengguna dikembalikan sebagai nilai.
run_request <- function(request, progress_file) {
  tryCatch({
    model <- pls_model(request$model$constructs, request$model$paths)
    list(result = run_analysis(request_data(request$data), model, request$settings,
                               write_progress(progress_file)))
  }, jalurpls_user_error = function(e) list(error = conditionMessage(e)))
}

# Kolom JSON: null berarti nilai kosong.
request_data <- function(columns) {
  if (!length(columns)) stop_user("Data belum dimuat.")
  if (length(unique(lengths(columns))) != 1) stop_user("Panjang kolom data tidak sama.")
  values <- lapply(columns, function(column) {
    vapply(column, function(v) if (is.numeric(v)) as.numeric(v) else NA_real_, 0)
  })
  as.data.frame(values, check.names = FALSE, optional = TRUE, col.names = names(columns))
}
