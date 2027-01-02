# <img src="brand/logo.svg" width="36" alt=""> SimpulSEM

**English** | [Bahasa Indonesia](README.id.md)

Free, open-source PLS-SEM that runs entirely in your browser. Draw the model, press Calculate, and read the results explained in plain language, in English or Indonesian.

**Open the app: https://madsyair.github.io/simpulsem/**

*Simpul* is Indonesian for "node" and the root of "to conclude". SIMPUL also stands for *Sistem Interaktif Model PLS Untuk variabel Laten*, an interactive PLS modeling system for latent variables.

All computation happens on your device, using R compiled to WebAssembly. Your data are never uploaded, and the app keeps working offline after the first visit.

## How to use it

1. Prepare your survey data as an Excel (.xlsx), CSV, or SPSS (.sav) file: column names in the first row, then one respondent per row.
2. Open the app, choose the file, and check the columns.
3. Group indicators into constructs and connect the constructs according to your hypotheses.
4. Press **Calculate** and read the results from top to bottom: measurement first, then the relationships.

**[Step-by-step manual with screenshots, from installation to report](https://madsyair.github.io/simpulsem/manual/en.html)**

Text answers such as "Strongly agree" or your own abbreviations can be turned into numbers in the app.

## Installation

SimpulSEM comes in three forms. Pick the one that suits you; all of them give the same numbers.

### 1. In the browser (nothing to install)

Open https://madsyair.github.io/simpulsem/ in Chrome or Edge. The first visit downloads about 20 MB; after that the app also works offline.

### 2. As a desktop app

- **Install from the browser (easiest):** open the link above in Chrome or Edge and choose *Install SimpulSEM* in the address bar. It gets its own icon and window and works offline.
- **Standalone app:** download the ZIP for your system from [Releases](https://github.com/madsyair/simpulsem/releases):
  - Windows: `SimpulSEM-win32-x64.zip`, then open `SimpulSEM.exe`
  - macOS (Apple silicon): `SimpulSEM-darwin-arm64.zip`; macOS (Intel): `SimpulSEM-darwin-x64.zip`, then open `SimpulSEM.app`
  - Linux: `SimpulSEM-linux-x64.zip`, then run `SimpulSEM`

  Extract everything before opening it. Compare the ZIP's SHA-256 code with `SHA256SUMS.txt` on the release page first (the manual shows how); if it differs, do not open it. The app is not code-signed, so Windows shows a SmartScreen notice (choose *More info* → *Run anyway*) and macOS asks for permission in *System Settings → Privacy & Security*.

### 3. As an R package

The statistical engine is an R package (R 4.1 or later). Install it from GitHub:

```r
install.packages("remotes")
remotes::install_github("madsyair/simpulsem@v0.5.3")
```

or, with pak, `pak::pak("madsyair/simpulsem")`. To cross-check results against cSEM and seminr, also install those packages: `install.packages(c("cSEM", "seminr"))`.

## What is included

| Included | Not yet (planned version) |
|---|---|
| PLS and PLSc, also with interactions and higher-order constructs; path, factor, centroid schemes | GSCA (0.6.0), CB-SEM (0.7.0) |
| Moderation with simple slopes, quadratic effects, three-way interactions, index of moderated mediation | CTA-PLS (0.6.1) |
| Reflective, formative, and higher-order constructs | FIMIX, POS (0.8.0) |
| Comparing two to five groups: MICOM, permutation tests, bootstrap MGA | |
| Cronbach's alpha, rho_A, rho_C, AVE, HTMT, Fornell-Larcker, cross loadings, VIF, redundancy analysis for formative constructs | |
| R², f², SRMR (saturated and estimated), mediation, importance-performance map (IPMA) with one answer scale per column | |
| Necessary condition analysis (NCA), also combined with the IPMA (cIPMA) | |
| Comparing models with BIC and CVPAT | |
| PLSpredict and CVPAT against two benchmarks; Gaussian copula check for endogeneity; parallel percentile bootstrapping | |
| Data table, variable descriptions, and data preparation with a history that can be undone and repeated in R; adds respondents or columns from a second file | |
| Opens Excel, CSV, and SPSS (.sav, .zsav) with labels and missing value codes; HTML report, Quarto and R Markdown, CSV, PNG, SVG, R script; bilingual | |
| Models built by dragging, with the keyboard, or by touch | |

## Accuracy

- Path coefficients and R² of the corporate reputation model match Hair et al. (2022) to three decimals.
- Weights, loadings, paths, R², f², and SRMR are tested against the R package [cSEM](https://github.com/FloSchuberth/cSEM); reliability and HTMT against [seminr](https://github.com/sem-in-r/seminr).
- Higher-order constructs match seminr's two-stage approach, and the published example of Sarstedt et al. (2019) to three decimals. Interactions equal a regression on the construct scores; the product term is not standardized again, so the coefficient is the change in slope per standard deviation of the moderator.
- PLSc with interactions matches cSEM up to a small difference in divisors. PLSc with a formative higher-order construct returns the population values of Van Riel et al. (2017). In simulations with a true effect of zero (5000 data sets each, 100 or 200 respondents), its 5% test rejected 5.6 to 6.3% of the time, about the same as standard PLS-SEM. With few respondents, treat an interval that barely excludes zero with caution.
- MICOM and IPMA match cSEM's `testMICOM()` and `doIPMA()`.
- NCA effect sizes and bottleneck tables match the R package [NCA](https://cran.r-project.org/package=NCA). Redundancy analysis matches the published SmartPLS results for the corporate reputation model to three decimals.
- CVPAT leads to the same conclusion as the authors' own code on their corporate reputation example. Their code predicts from the direct predictors; the losses that SimpulSEM shows for that way of predicting agree to within 0.01. SimpulSEM also predicts from the first constructs in the model, which gives slightly different losses.
- The Gaussian copula was checked by simulation. It works poorly when scores are close to normal or a construct has one question, so SimpulSEM skips those paths and says why.
- The browser gives the same numbers as R for the same random seed, whatever the number of CPU cores.
- Output files published by the SmartPLS authors match too: construct scores of 336 respondents (to nine decimals), moderation with simple slopes, moderated mediation, and the cIPMA Excel template. We have not run SmartPLS ourselves.

Before you report important results, choose Download R and Quarto on the Results page. The R script repeats the analysis and cross-checks it with cSEM.

## Use the engine from R

After [installing the package](#3-as-an-r-package):

```r
library(simpulsem)
example <- example_survey()
result <- run_analysis(example$data, example$model, list(bootstrap = 1000), cores = 2)
result$answers
```

## Development

| Folder | Content |
|---|---|
| `R/`, `tests/testthat/` | Statistical engine and its tests (base R only) |
| `app/`, `tests/js/`, `e2e/` | Browser interface and its tests |
| `desktop/`, `scripts/` | Desktop wrapper and build scripts |
| `harness/` | Requirements, formula verification, design decisions, reviews (in Indonesian) |

```sh
npm ci
npm run build && npm run serve          # http://127.0.0.1:8123
Rscript -e 'testthat::test_local(".")'  # engine
npm test && npm run test:browser        # interface
npm run desktop -- win32 x64            # desktop package
```

To add a results table, add a `module()` in one `R/module-*.R` file: the screen, the report, and the CSV follow. Text is written side by side in both languages: `say("English", "Indonesia")` in R and `t('English', 'Indonesia')` in JavaScript.

## Hosting it on campus

Copy the contents of `dist/` to any HTTPS web server. The server only hands out static files (about 29 MB per new user, 18 MB when compressed). It computes nothing and stores nothing. Autosaved projects stay in the browser, shared by every page on the same address, so for confidential data give the app its own address or use the desktop version.

## License

GPL-3 or later. The core algorithm was developed from [PLS Studio](https://github.com/Nicholas-Martin007/R-SEM-PLS) by Nicholas Martin (GPL-3). The app bundles [WebR](https://docs.r-wasm.org/webr/) and R. SimpulSEM is not affiliated with SmartPLS GmbH.

The practice data in the app and the manual are simulated. The corporate reputation data of Hair et al. (2022) are used only to test and evaluate the engine, through the R package seminr, and are not distributed here. One SPSS test file comes from [ReadStat](https://github.com/WizardMac/ReadStat) (MIT). Sources and terms: [DATA.md](DATA.md) (in Indonesian).
