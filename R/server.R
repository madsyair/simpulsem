MAX_UPLOAD_BYTES <- 20 * 1024^2

#' Menjalankan aplikasi grafis
#'
#' Pada komputer pribadi, `run_app()` membuka jendela aplikasi dan berhenti
#' sendiri setelah jendela ditutup. Pada server kampus, pakai
#' `run_app(host = "0.0.0.0", port = 8080, desktop = FALSE)` di belakang
#' peladen web yang menyediakan HTTPS dan login kampus.
#'
#' Data pengguna tidak ditulis ke cakram server. Data dikirim setiap kali
#' analisis dijalankan dan hasilnya dihapus dari memori setelah 15 menit.
#'
#' @param host Alamat yang didengarkan. Bawaan hanya menerima komputer ini.
#' @param port Nomor porta; `NULL` memilih porta kosong.
#' @param desktop `TRUE` membuka jendela aplikasi.
#' @return Tidak mengembalikan nilai; fungsi berjalan sampai dihentikan.
#' @examples
#' if (interactive()) run_app()
#' @export
run_app <- function(host = "127.0.0.1", port = NULL, desktop = TRUE) {
  port <- port %||% httpuv::randomPort()
  queue <- new_job_queue()
  windows <- new_window_counter()
  server <- httpuv::startServer(host, port, app_handlers(queue, random_token(), windows))
  on.exit({
    httpuv::stopServer(server)
    stop_queue(queue)
  })
  url <- paste0("http://", if (host == "0.0.0.0") "localhost" else host, ":", port)
  message("JalurPLS berjalan di ", url, "\nTekan Ctrl+C untuk berhenti.")
  if (desktop) open_window(url)
  while (!desktop || !windows$all_closed()) {
    httpuv::service(250)
    advance_queue(queue)
  }
  invisible(NULL)
}

# Menghitung jendela yang terbuka lewat WebSocket. Jeda mencegah aplikasi
# berhenti saat halaman hanya dimuat ulang.
new_window_counter <- function(grace_seconds = 8) {
  open <- 0
  closed_at <- NULL
  list(
    opened = function() {
      open <<- open + 1
      closed_at <<- NULL
    },
    closed = function() {
      open <<- max(0, open - 1)
      if (open == 0) closed_at <<- Sys.time()
    },
    all_closed = function(now = Sys.time()) {
      !is.null(closed_at) && as.numeric(difftime(now, closed_at, units = "secs")) > grace_seconds
    }
  )
}

app_handlers <- function(queue, token, windows = new_window_counter()) {
  assets <- system.file("app", package = "jalurpls")
  list(
    onHeaders = function(req) {
      size <- suppressWarnings(as.numeric(req$HTTP_CONTENT_LENGTH %||% 0))
      if (is.na(size) || size > MAX_UPLOAD_BYTES) error_response(413L, "Berkas melebihi 20 MB.")
    },
    call = function(req) handle_request(req, queue, token, assets),
    onWSOpen = function(ws) {
      windows$opened()
      ws$onClose(windows$closed)
    },
    staticPaths = list("/assets" = httpuv::staticPath(assets, indexhtml = FALSE, headers = SECURITY_HEADERS))
  )
}

SECURITY_HEADERS <- list(
  "X-Content-Type-Options" = "nosniff", "Cache-Control" = "no-cache",
  "Referrer-Policy" = "no-referrer",
  "Content-Security-Policy" = paste(
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline';",
    "img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"
  )
)

respond <- function(status, type, body) {
  list(status = status, headers = c(list("Content-Type" = type), SECURITY_HEADERS), body = body)
}

json_response <- function(value, status = 200L) {
  body <- jsonlite::toJSON(value, auto_unbox = TRUE, digits = NA, na = "null", null = "null",
                           dataframe = "rows")
  respond(status, "application/json; charset=utf-8", as.character(body))
}

error_response <- function(status, message) json_response(list(error = message), status)

# Token di halaman mencegah situs lain mengirim perintah ke aplikasi ini.
handle_request <- function(req, queue, token, assets) {
  route <- paste(req$REQUEST_METHOD, req$PATH_INFO)
  if (route == "GET /") {
    page <- paste(readLines(file.path(assets, "index.html"), encoding = "UTF-8"), collapse = "\n")
    return(respond(200L, "text/html; charset=utf-8", sub("__TOKEN__", token, page, fixed = TRUE)))
  }
  if (route == "GET /health") return(json_response(list(status = "ok")))
  if (!identical(req$HTTP_X_JALURPLS_TOKEN, token)) {
    return(error_response(403L, "Sesi sudah berakhir. Muat ulang halaman."))
  }
  tryCatch(
    route_api(req, route, queue),
    jalurpls_user_error = function(e) error_response(422L, conditionMessage(e)),
    error = function(e) {
      message("Galat server: ", conditionMessage(e))
      error_response(500L, "Terjadi galat pada server. Laporkan kepada pengelola aplikasi.")
    }
  )
}

route_api <- function(req, route, queue) {
  if (route == "GET /api/example") {
    example <- example_survey()
    return(json_response(list(data = as.list(example$data), model = model_json(example$model))))
  }
  if (route == "POST /api/import") return(import_csv(req))
  if (route == "POST /api/jobs") {
    request <- parse_json(req$rook.input$read())
    return(json_response(list(id = submit_job(queue, request)), 202L))
  }
  id <- sub("^/api/jobs/", "", req$PATH_INFO)
  if (!grepl("^[0-9a-f]{32}$", id)) return(error_response(404L, "Alamat tidak ditemukan."))
  if (req$REQUEST_METHOD == "DELETE") {
    cancel_job(queue, id)
    return(json_response(list(status = "cancelled")))
  }
  advance_queue(queue)
  state <- job_state(queue, id)
  if (is.null(state)) return(error_response(404L, "Hasil sudah kedaluwarsa. Jalankan ulang analisis."))
  json_response(state)
}

parse_json <- function(raw) {
  request <- tryCatch(jsonlite::fromJSON(rawToChar(raw), simplifyVector = FALSE), error = function(e) NULL)
  if (!is.list(request) || !all(c("data", "model") %in% names(request))) {
    stop_user("Permintaan tidak lengkap.")
  }
  request$settings <- as.list(request$settings)
  request
}

import_csv <- function(req) {
  file <- tempfile(fileext = ".csv")
  on.exit(unlink(file))
  writeBin(req$rook.input$read(), file)
  codes <- suppressWarnings(as.numeric(strsplit(req$HTTP_X_MISSING_CODES %||% "", ",")[[1]]))
  survey <- read_survey(file, codes[!is.na(codes)])
  json_response(list(data = as.list(survey$data), ignored = I(survey$ignored)))
}

model_json <- function(model) {
  edges <- which(model$inner > 0, arr.ind = TRUE)
  list(
    constructs = lapply(model$constructs, function(name) {
      list(name = name, mode = model$mode[[name]], indicators = I(model$indicators[[name]]))
    }),
    paths = lapply(seq_len(nrow(edges)), function(k) model$constructs[edges[k, ]])
  )
}
