# SimpulSEM 0.3.0 (unreleased)

- Compare two groups: measurement invariance (MICOM), a permutation test for every path and specific indirect effect, and bootstrap MGA as a second test. The group column may contain words, such as Female and Male.
- Importance-performance map (IPMA) for every target construct, with the answer scale you choose.
- `compare_groups()` and `run_analysis(group = )` do the same in R, and the R script includes them.
- Projects saved with older versions still open.

# SimpulSEM 0.2.0 (2027-01-01)

- Moderation (two-stage approach) with simple slopes as a table and a chart, and quadratic effects. Click a path to add them.
- Higher-order constructs, reflective or formative, with the disjoint two-stage approach.
- Excel files (.xlsx) open directly. The diagram downloads as PNG or SVG.
- Projects saved with 0.1.0 still open.
- Internals: one module per analysis in R, and one file per task in the interface.

# SimpulSEM 0.1.0 (2026-12-31)

First release.

- PLS and PLSc with path, factor, and centroid weighting; reflective and formative constructs.
- Parallel percentile bootstrapping in the browser through WebAssembly; the same seed gives the same numbers on any number of cores.
- Measurement and structural assessment in plain language: reliability, AVE, HTMT, Fornell-Larcker, cross loadings, VIF, R², f², SRMR, mediation, PLSpredict.
- Interactive canvas, bilingual interface (English and Indonesian), offline use, autosave, and an illustrated manual.
- HTML report, CSV tables, and an R script that repeats the analysis and cross-checks it with cSEM.
