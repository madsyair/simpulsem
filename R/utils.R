# Galat yang aman ditampilkan apa adanya kepada pengguna. Galat lain dianggap
# cacat program dan hanya muncul di konsol.
stop_user <- function(...) {
  stop(structure(
    class = c("simpulsem_user_error", "error", "condition"),
    list(message = paste0(...), call = NULL)
  ))
}

quote_list <- function(x) paste0("\"", x, "\"", collapse = ", ")

quote_each <- function(x) paste0("\"", x, "\"")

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
  kind <- if (whole) say("a whole number", "bilangan bulat") else say("a number", "angka")
  stop_user(say("%s must be %s between %s and %s.", "%s harus berupa %s antara %s dan %s.",
                label, kind, format(lower, scientific = FALSE), format(upper, scientific = FALSE)))
}

SCHEMES <- c("path", "factor", "centroid")
MISSING_METHODS <- c("mean", "casewise")

check_choice <- function(value, label, choices) {
  if (!is.character(value) || length(value) != 1 || !value %in% choices) {
    stop_user(say("%s must be one of: %s.", "%s harus salah satu dari: %s.", label, paste(choices, collapse = ", ")))
  }
  value
}

# NULL bila gagal karena data atau modelnya; galat program tetap terlihat.
try_user <- function(result) tryCatch(result, simpulsem_user_error = function(e) NULL)
