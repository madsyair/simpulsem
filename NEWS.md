# SimpulSEM 0.5.3 (2027-01-02)

Security and corrections. Results are identical to 0.5.2 for the same settings and random seed.

- Damaged or malicious files: Excel and SPSS files with false sizes, and ZIP archives that expand without limit, are refused at once. They could freeze the page.
- The HTML report carries its own security policy, so a script hidden in a project file cannot run or load anything from the report.
- Damaged coding of text answers in a project file is refused, and line breaks in names no longer change the layout of the Quarto report.
- Desktop: only links to this project open in the browser.
- Downloads: every release lists SHA-256 checksums, and the manual shows how to check a download before you open it. `SECURITY.md` tells how to report a problem.
- Releases and the website are built with fewer permissions, from pinned actions, and only from this repository.
- The project report is no longer part of the repository. Its results file in 0.5.1 held prediction errors per respondent, from which answers could be worked back.
- PLSc with interactions: the release simulation was repeated with 5000 new data sets per case. The 5% test rejects a true zero 5.6 to 6.3% of the time, within the 3 to 7% set beforehand; two cases had been just above 7% with 1000 data sets.
- Manual: how to start clean after the example, a second moderator step by step, significance by the interval instead of the p value, charts that stay readable on a phone, and clearer marks in the pictures.

# SimpulSEM 0.5.2 (2027-01-02)

- Moderated mediation: when a moderator changes one leg of an indirect effect, the results show that indirect effect at low, average, and high moderator values, with the index of moderated mediation and its bootstrap interval.
- Comparing models: save a model, change the paths, and calculate. BIC with Akaike weights for each target, and CVPAT for which model predicts new respondents better.
- Comparing three to five groups: one test across all groups, then every pair with the Holm correction. Each pair shows its own measurement invariance (MICOM), and the same permutation test as comparing those two groups alone.
- Three-way interactions: click a moderation and add a second moderator. Four simple slopes as a table and a chart, tests of their differences, and a warning when the sample is too small to find the interaction.
- PLSc now works with interactions, quadratic effects, and higher-order constructs.
- The manual now starts with download and installation (browser, Windows, macOS, Linux, R, campus server) and explains every data tool, setting, and extra analysis step by step, with a second practice file and three flow charts.
- R: `pls_model()` accepts a fourth name in an interaction, and `compare_groups()` accepts three to five groups.
- All results that were already in 0.5.1 are identical for the same settings and random seed.

# SimpulSEM 0.5.1 (2027-01-01)

- Necessary condition analysis (NCA): which constructs must reach a certain level before the target can be high. CE-FDH or CR-FDH ceiling line, effect size d with a permutation test, bottleneck tables, and a plot for every pair.
- Combined importance-performance map (cIPMA): switch on both IPMA and NCA. White circles are necessary constructs; larger circles mean more respondents are below the level needed.
- Redundancy analysis: click a formative construct and choose its overall question.
- Gaussian copula: checks each path for endogeneity. Paths for which the method is unreliable are skipped with the reason.
- CVPAT in every result: tests whether the model predicts better than the indicator averages and a linear model. In R, `compare_predictions()` compares two models.
- An old error message now disappears when you press Calculate again.
- All results that were already in 0.5.0 are identical for the same settings and random seed.

# SimpulSEM 0.5.0 (2027-01-01)

- Drag and drop: drag Reflective, Formative, Higher-order, or Moderation from the palette onto the canvas, and indicators onto a construct, the canvas, or back to the list. Column headers, history steps, and columns onto a preparation tool can be dragged too. It works by mouse and by touch (press and hold first, except on the palette and the canvas), and every drag has a keyboard or button equivalent.
- Opens SPSS files (.sav and .zsav), including variable labels, value labels, missing value codes, and measurement levels.
- Merge files: add respondents from a file with the same questions, or add columns matched by a respondent ID. You see what will match before you apply it, and the R script repeats it.
- IPMA can use a different answer scale for each column, for questionnaires that mix 1 to 5 and 1 to 7.
- Fixed: with weakly related indicators, one bootstrap sample with an unbounded HTMT stopped the whole calculation. The other results now appear, and the interval is reported.
- New R functions: `append_rows()`, `join_columns()`, and `move_column()`.
- Internals: one contract for estimation methods, so GSCA and CB-SEM can be added with their own settings and results. PLS results are identical to 0.4.0.

# SimpulSEM 0.4.0 (2027-01-01)

- Data table: see, type, edit, sort, search, and paste data, including text columns. New data can be typed from an empty table.
- Variables: name, label, type, role, measurement level, answer scale, value labels, and missing value codes for every column.
- Prepare data: check everything at once, reverse scores, change codes, make groups, calculate and split columns, and keep or remove respondents, each with a preview. Removing respondents requires a reason.
- History: every change is a step that can be switched off. The report lists the steps and compares the path coefficients with and without the removed respondents.
- Assumption checks in every result: sample size, collinearity, common method bias (full collinearity VIF), and straight-line relationships (Ramsey RESET), plus what PLS-SEM does not require and what the data cannot show.
- New file formats: `.simpul` for projects and `.simpuldata` for data only. Both are ZIP archives with CSV and JSON inside. Older projects still open.
- Downloads for R now come as one ZIP with the script, the data without identity columns, and the report as Quarto and R Markdown. `report_section()` writes each part.
- Columns that look like personal identity are hidden on screen and left out of reports, scripts, and shared data.
- New R functions repeat every preparation step, for example `reverse_score()` and `keep_rows()`.

# SimpulSEM 0.3.0 (2027-01-01)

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
