# 03 — Desain

```
peramban / jendela desktop            proses R utama               proses R pekerja
model.js  canvas.js  results.js --->  server.R  jobs.R  ------->  analysis.R
        (keadaan + data)              (HTTP, token, antrean)       estimate / bootstrap / predict
                                                                   crosscheck (cSEM) / interpret / report
```

| FR | Elemen |
|---|---|
| FR-001 | `read_survey()`, `prepare_data()` |
| FR-002 | `pls_model()`, `model.js`, `canvas.js` |
| FR-003, FR-004 | `estimate_pls()`, `algorithm.R` |
| FR-005, FR-006 | `quality.R` |
| FR-007 | `bootstrap_pls()` |
| FR-008 | `predict_pls()` |
| FR-009 | `crosscheck_csem()` |
| FR-010 | `interpret_pls()` |
| FR-011 | `report_html()`, `report_script()`, `toCsv()` |
| FR-012 | `run_app()`, `server.R`, `jobs.R`, `inst/app` |
| FR-013 | `desktop.R`, `desktop/` |

Aturan: inti statistik tidak mengenal web; antarmuka tidak menghitung statistik; galat untuk pengguna memakai kelas `jalurpls_user_error`.
