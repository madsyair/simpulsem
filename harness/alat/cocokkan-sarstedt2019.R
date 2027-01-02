# Higher-order construct dibandingkan dengan Sarstedt dkk. (2019), Tabel A2 dan Bagian 5,
# kolom disjoint two-stage. Datanya milik penulis, dibaca dari folder bahan, tidak disalin ke repo.
# Rscript ../draf-harness/alat/cocokkan-sarstedt2019.R ../bahan
bahan <- commandArgs(TRUE)[1]
suppressMessages(pkgload::load_all(quiet = TRUE))
dir <- tempfile(); utils::unzip(file.path(bahan, "Higer-order constructs in PLS-SEM - AMJ.zip"), exdir = dir)
d <- read.csv(list.files(dir, "361-ND1.txt$", recursive = TRUE, full.names = TRUE))
items <- list(QUAL = paste0("qual_", 1:8), PERF = paste0("perf_", 1:5), CSOR = paste0("csor_", 1:5), ATTR = paste0("attr_", 1:3),
              COMP = paste0("comp_", 1:3), LIKE = paste0("like_", 1:3), CUSA = "cusa", CUSL = paste0("cusl_", 1:3))
formed <- c("QUAL", "PERF", "CSOR", "ATTR")
rute <- c(lapply(formed, c, "REPU"), list(c("REPU", "CUSA"), c("REPU", "CUSL"), c("CUSA", "CUSL")))
terbit <- list(
  reflective = c(.468, .157, .154, .195, .553, .308, .536, .736, .306, .564, .904, .923, .802, .808, .910, .834),
  formative = c(.457, .135, .172, .196, .561, .331, .520, .717, .315, .574, .386, .700, 1.813))
for (mode in names(terbit)) {
  blocks <- c(lapply(names(items), function(v) construct(v, items[[v]], if (v %in% formed) "formative" else "reflective")),
              list(list(name = "REPU", mode = mode, components = c("COMP", "LIKE"))))
  f <- estimate_pls(d, pls_model(blocks, rute))
  hasil <- c(f$paths[do.call(rbind, rute)], f$r2[c("REPU", "CUSA", "CUSL")],
             if (mode == "reflective") c(f$loadings[c("COMP", "LIKE"), "REPU"], f$reliability["REPU", ])
             else c(f$weights[c("COMP", "LIKE"), "REPU"], outer_vif(f$r, f$model)[["COMP"]]))
  selisih <- max(abs(round(hasil, 3) - terbit[[mode]]))
  cat(sprintf("%s: %d angka, selisih terbesar %.3f\n", mode, length(hasil), selisih)); if (selisih > 5e-4) print(rbind(hasil, terbit[[mode]]))
}
