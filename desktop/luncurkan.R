# Memasang JalurPLS bila belum ada, lalu membuka jendelanya.
# Dipanggil oleh JalurPLS.bat (Windows), JalurPLS.command (macOS), dan jalurpls.sh (Linux).
folder <- commandArgs(TRUE)[1]
package_file <- list.files(folder, "^jalurpls_.*\\.tar\\.gz$", full.names = TRUE)
if (length(package_file) != 1) stop("Berkas jalurpls_*.tar.gz harus berada di folder yang sama dengan peluncur.")
version <- sub("^jalurpls_(.*)\\.tar\\.gz$", "\\1", basename(package_file))

library_folder <- Sys.getenv("R_LIBS_USER")
dir.create(library_folder, recursive = TRUE, showWarnings = FALSE)
.libPaths(c(library_folder, .libPaths()))

is_installed <- function(name) requireNamespace(name, quietly = TRUE)
needed <- c("callr", "httpuv", "jsonlite", "openssl")
missing <- needed[!vapply(needed, is_installed, NA)]
if (length(missing)) {
  message("Pemasangan pertama memerlukan internet dan beberapa menit...")
  install.packages(missing, lib = library_folder, repos = "https://cloud.r-project.org")
}
if (!is_installed("cSEM")) {
  message("Memasang cSEM untuk pemeriksaan silang...")
  tryCatch(
    install.packages("cSEM", lib = library_folder, repos = "https://cloud.r-project.org"),
    error = function(e) message("cSEM tidak terpasang; aplikasi tetap berjalan tanpa pemeriksaan silang.")
  )
}
if (!is_installed("jalurpls") || packageVersion("jalurpls") != version) {
  if ("jalurpls" %in% loadedNamespaces()) unloadNamespace("jalurpls")
  install.packages(package_file, lib = library_folder, repos = NULL, type = "source")
}
jalurpls::run_app()
