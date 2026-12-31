# <img src="brand/logo.svg" width="36" alt=""> SimpulSEM

**English** | [Bahasa Indonesia](README.id.md)

Free, open-source PLS-SEM that runs entirely in your browser. Draw the model, press Calculate, and read the results explained in plain language, in English or Indonesian.

**Open the app: https://madsyair.github.io/simpulsem/**

*Simpul* is Indonesian for "node" and the root of "to conclude". SIMPUL also stands for *Sistem Interaktif Model PLS Untuk variabel Laten*, an interactive PLS modeling system for latent variables.

All computation happens on your device, using R compiled to WebAssembly. Your data are never uploaded, and the app keeps working offline after the first visit.

## How to use it

1. Save your survey data from Excel or Google Sheets as CSV: column names in the first row, then one respondent per row.
2. Open the app, choose the file, and check the columns.
3. Group indicators into constructs and connect the constructs according to your hypotheses.
4. Press **Calculate** and read the results from top to bottom: measurement first, then the relationships.

**[Step-by-step manual with screenshots](https://madsyair.github.io/simpulsem/manual/en.html)**

Text answers such as "Strongly agree" or your own abbreviations can be turned into numbers in the app.

## Desktop

- **Easiest:** open the link above in Chrome or Edge and choose *Install SimpulSEM* in the address bar. It works offline.
- **Standalone app:** download the ZIP from [Releases](https://github.com/madsyair/simpulsem/releases), extract everything, and open `SimpulSEM.exe` (Windows), `SimpulSEM.app` (macOS), or `SimpulSEM` (Linux). The app is not code-signed, so Windows shows a SmartScreen notice and macOS asks for permission in Privacy & Security.

## What is included

| Included | Not yet |
|---|---|
| PLS and PLSc; path, factor, centroid schemes | Moderation and quadratic effects |
| Reflective and formative constructs | Higher-order constructs |
| Parallel percentile bootstrapping | MGA and MICOM |
| Cronbach's alpha, rho_A, rho_C, AVE, HTMT, Fornell-Larcker, cross loadings, VIF | IPMA and NCA |
| R², f², SRMR (saturated and estimated), mediation | FIMIX, POS, CTA-PLS |
| PLSpredict | CVPAT, redundancy analysis, Gaussian copula |
| HTML report, CSV, R script; bilingual | CB-SEM |

## Accuracy

- Path coefficients and R² of the corporate reputation model match Hair et al. (2022) to three decimals.
- Weights, loadings, paths, R², f², and SRMR are tested against the R package [cSEM](https://github.com/FloSchuberth/cSEM); reliability and HTMT against [seminr](https://github.com/sem-in-r/seminr).
- The browser gives the same numbers as R for the same random seed, whatever the number of CPU cores.
- It has not been compared directly with SmartPLS.

Before you report important results, download the R script from the Results page. It repeats the analysis and cross-checks it with cSEM.

## Use the engine from R

```r
remotes::install_github("madsyair/simpulsem")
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

To add a results table, edit only `R/tables.R`: the screen, the report, and the CSV follow. Text is written side by side in both languages: `say("English", "Indonesia")` in R and `t('English', 'Indonesia')` in JavaScript.

## Hosting it on campus

Copy the contents of `dist/` to any HTTPS web server. The server only hands out static files (about 27 MB per new user, 19 MB when compressed). It computes nothing and stores nothing. Autosaved projects stay in the browser, shared by every page on the same address, so for confidential data give the app its own address or use the desktop version.

## License

GPL-3 or later. The core algorithm was developed from [PLS Studio](https://github.com/Nicholas-Martin007/R-SEM-PLS) by Nicholas Martin (GPL-3). The app bundles [WebR](https://docs.r-wasm.org/webr/) and R. SimpulSEM is not affiliated with SmartPLS GmbH.
