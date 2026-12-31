# Membuka jendela tanpa bilah alamat memakai Chrome, Edge, atau Chromium.
# Bila tidak ada, aplikasi terbuka di peramban bawaan.
open_window <- function(url, browser = find_browser()) {
  if (is.null(browser)) {
    utils::browseURL(url)
    return(invisible("browser"))
  }
  system2(browser, c(paste0("--app=", url), "--window-size=1360,860"),
          wait = FALSE, stdout = FALSE, stderr = FALSE)
  invisible("window")
}

find_browser <- function(candidates = browser_candidates()) {
  found <- candidates[nzchar(candidates) & file.exists(candidates)]
  if (length(found)) unname(found[1]) else NULL
}

browser_candidates <- function(system = Sys.info()[["sysname"]]) {
  if (system == "Windows") {
    roots <- Sys.getenv(c("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"))
    programs <- c("Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe")
    return(as.vector(outer(roots[nzchar(roots)], programs, file.path)))
  }
  if (system == "Darwin") {
    return(c("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
             "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"))
  }
  Sys.which(c("google-chrome", "chromium", "chromium-browser", "microsoft-edge"))
}
