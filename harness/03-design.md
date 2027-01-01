# 03 — Desain

```
antarmuka (utas utama)                     pekerja WebAssembly (1 sampai 6)
main.js  ── state.js; model.js, data.js (murni)      R + engine.R
   │     ── layout.js (murni), canvas.js      web_estimate  → pls_model, estimate_pls
   │     ── results.js, report.js             web_job       → run_job (potongan 100 sampel)
   └── engine.js ── pesan ────────────────▶   web_result    → bootstrap_summary, predict_pls,
        store.js (IndexedDB)                                   interpret_pls, display_tables
```

| FR | Elemen |
|---|---|
| FR-001 | `read_survey()`, `data.js` |
| FR-002, FR-015 | `pls_model()`, `model.js`, `layout.js`, `canvas.js`, `renderGuide()` |
| FR-003, FR-004 | `estimate_pls()`, `algorithm.R` |
| FR-005, FR-006 | `quality.R` |
| FR-007, FR-014 | `bootstrap_pls()`, `bootstrap_chunk()`, `analyse()` di `engine.js` |
| FR-008 | `predict_pls()` |
| FR-009 | `crosscheck_csem()`, `report_script()` |
| FR-010 | `interpret_pls()`, `path_answers()` |
| FR-011 | `display_tables()`, `report.js`, `report_script()` |
| FR-012 | `webapp.R`, `scripts/build.mjs`, `sw.template.js` |
| FR-016 | `say()`, `language.js` |
| FR-017 | `fit_interactions()`, `module-moderation.R`, `addInteraction()`, `slopes.js` |
| FR-018 | `model$lower`, `fit_matrix()`, `addHigher()` |
| FR-019 | `excel.js`, `image.js` |
| FR-020 | `modules.R`, `registry.R`, `module-*.R`, `test-architecture.R` (ADR-008), `state.js`, `toolbar.js`, `model-view.js`, `data-view.js` |
| FR-021 | `groups.R`, `compare_groups()`, `module-groups.R`, `groups.js` |
| FR-022 | `ipma.R`, `module-ipma.R`, `ipma.js` |
| FR-023, FR-024 | `parse_survey()`, `dataset.js`, `sheet.js`, `data-edit.js` |
| FR-025 | `variables.js`, `prepare/table.js`, `codebook()` |
| FR-026, FR-027 | `prepare/*.js`, `prepare-view.js`, `history.js`, `R/prepare.R` (ADR-009) |
| FR-028 | `checks.js` |
| FR-029 | `files.js`, `zip.js`, `project.js`, `desktop/main.cjs` |
| FR-030 | `analysis-package.js`, `R/report.R` |
| FR-031 | `assumptions.R`, `module-assumptions.R` |
| FR-013 | `manifest.webmanifest`, `desktop/main.cjs` |

Aturan: inti statistik tidak mengenal web dan hanya memakai R dasar; antarmuka tidak menghitung statistik dan tidak menyimpan ambang; galat untuk pengguna memakai kelas `simpulsem_user_error`; setiap tabel didefinisikan sekali di satu `module-*.R`.
