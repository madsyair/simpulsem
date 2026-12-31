# Galat yang aman ditampilkan apa adanya kepada pengguna. Galat lain dianggap
# cacat program dan hanya dicatat di log server.
stop_user <- function(...) {
  stop(structure(
    class = c("simpulsem_user_error", "error", "condition"),
    list(message = paste0(...), call = NULL)
  ))
}

quote_list <- function(x) paste0("\"", x, "\"", collapse = ", ")

as_text <- function(x) {
  if (is.null(x) || length(x) != 1 || is.na(x)) "" else trimws(as.character(x))
}

`%||%` <- function(a, b) if (is.null(a)) b else a

ARROW <- " -> "

path_label <- function(from, to) paste0(from, ARROW, to)

# Mengalikan setiap kolom matriks dengan satu angka.
scale_columns <- function(x, factor) x * rep(factor, each = nrow(x))

check_number <- function(value, label, lower, upper, whole = FALSE) {
  single <- is.numeric(value) && length(value) == 1 && is.finite(value)
  valid <- single && all(value >= lower, value <= upper, !whole || value == round(value))
  if (valid) return(value)
  kind <- if (whole) "bilangan bulat" else "angka"
  stop_user(label, " harus berupa ", kind, " antara ", lower, " dan ", upper, ".")
}

SCHEMES <- c("path", "factor", "centroid")
MISSING_METHODS <- c("mean", "casewise")

check_choice <- function(value, label, choices) {
  if (!is.character(value) || length(value) != 1 || !value %in% choices) {
    stop_user(label, " harus salah satu dari: ", paste(choices, collapse = ", "), ".")
  }
  value
}
