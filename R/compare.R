# Membandingkan model calon dengan model pembanding (rivals): BIC dan Akaike
# weight per konstruk tujuan (F-26), dan CVPAT (F-24). Semua model dihitung dari
# data dan pengaturan yang sama.
MAX_RIVALS <- 5

#' Membandingkan beberapa model untuk data yang sama
#'
#' BIC menimbang ketepatan model dengan banyaknya prediktor: makin kecil makin
#' baik. Akaike weight menyatakan dukungan relatif bagi setiap model di antara
#' model yang dibandingkan. CVPAT menguji apakah galat prediksi model pertama
#' berbeda dari setiap model lainnya.
#'
#' @param data `data.frame` indikator.
#' @param models Daftar bernama berisi hasil [pls_model()]. Model pertama adalah
#'   model yang sedang dianalisis, sisanya pembandingnya.
#' @param settings Pengaturan seperti pada [run_analysis()].
#' @param cores Banyaknya inti prosesor.
#' @return `list` berisi `bic` dan `cvpat`, keduanya `data.frame`, serta
#'   `refused`, yaitu alasan pembanding yang tidak dapat dibandingkan.
#' @references
#' Sharma, P. N., dkk. (2021). Prediction-oriented model selection in partial
#' least squares path modeling. *Decision Sciences*, 52(3), 567-607.
#'
#' Liengaard, B. D., dkk. (2021). Prediction: coveted, yet forsaken?
#' *Decision Sciences*, 52(2), 362-392.
#' @examples
#' contoh <- example_survey(100)
#' lain <- pls_model(
#'   lapply(contoh$model$constructs, function(name) {
#'     list(name = name, mode = "reflective", indicators = contoh$model$indicators[[name]])
#'   }),
#'   list(c("Quality", "Satisfaction"), c("Image", "Loyalty"), c("Satisfaction", "Loyalty"))
#' )
#' compare_models(contoh$data, list(Utama = contoh$model, Lain = lain))$bic
#' @export
compare_models <- function(data, models, settings = list(), cores = 1) {
  settings <- complete_settings(settings)
  if (length(models) < 2 || is.null(names(models)) || !all(nzchar(names(models)))) {
    stop_user(say("Give at least two models, each with a name.", "Berikan paling sedikit dua model, masing-masing dengan nama."))
  }
  fit <- estimate_model(data, models[[1]], settings)
  if (!is_usable(fit)) stop_user(say("The first model has no usable solution.", "Model pertama tidak punya solusi yang layak."))
  rivals <- rival_fits(data, models[-1], settings, names(models)[1])
  jobs <- rival_jobs(fit, rivals)
  draws <- run_parallel(seq_len(NROW(jobs)), function(k) rival_chunk(jobs[k, ], fit, rivals, settings$seed), cores)
  prediction <- try_user(predict_pls(fit, rival_folds(fit), seed = settings$seed))
  result <- rival_summary(fit, rivals, jobs, draws, prediction)
  result[c("bic", "cvpat", "refused")]
}

# Estimasi setiap pembanding; yang gagal membawa alasannya dalam kedua bahasa.
rival_fits <- function(data, models, settings, name = NULL) {
  if (!length(models)) return(NULL)
  if (length(models) > MAX_RIVALS) stop_user(say("Compare with at most %d other models.", "Bandingkan dengan paling banyak %d model lain.", MAX_RIVALS))
  labels <- names(models)
  if (is.null(labels) || !all(nzchar(labels)) || anyDuplicated(c(labels, name))) {
    stop_user(say("Every model that is compared needs its own name.", "Setiap model yang dibandingkan perlu nama sendiri."))
  }
  # Analisis tambahan hanya untuk model utama.
  settings$copula <- FALSE
  fits <- lapply(models, function(model) {
    in_both_languages(function() {
      model$globals <- NULL
      fit <- estimate_model(data, model, settings)
      if (!is_usable(fit)) stop_user(say("This model has no usable solution.", "Model ini tidak punya solusi yang layak."))
      fit
    })
  })
  list(name = name %||% "", fits = fits)
}

# Kelompok atau pembanding yang tidak dapat dihitung menjadi temuan; analisis
# utamanya tetap berguna. Hasil `run()`, atau list(failed = ...) berisi pesannya dalam kedua bahasa
# supaya ikut berganti bersama layar.
in_both_languages <- function(run) {
  message_in <- function(language) {
    before <- current_language()
    on.exit(set_language(before))
    set_language(language)
    tryCatch(run(), simpulsem_user_error = conditionMessage)
  }
  tryCatch(run(), simpulsem_user_error = function(e) list(failed = list(en = message_in("en"), id = message_in("id"))))
}

same_respondents <- function(fit, other) identical(fit$rows, other$rows)

# Konstruk tujuan yang sama: ada di kedua model, diprediksi di keduanya, dan
# diukur dengan indikator serta cara yang sama.
shared_targets <- function(fit, other) {
  both <- intersect(names(fit$r2), names(other$r2))
  both[vapply(both, function(name) {
    setequal(measured_items(fit$model, name), measured_items(other$model, name)) && fit$model$mode[[name]] == other$model$mode[[name]]
  }, NA)]
}

# Indikator mentah sebuah konstruk; komponen higher-order construct diteruskan ke indikatornya.
measured_items <- function(model, name) {
  items <- model$indicators[[name]]
  parts <- intersect(items, model$measured$parts)
  c(setdiff(items, parts), paste(rep(parts, lengths(model$lower$indicators[parts])), unlist(model$lower$indicators[parts], use.names = FALSE), recycle0 = TRUE))
}

predicted_items <- function(model) {
  unlist(model$indicators[model$endogenous[!is_higher(model)[model$endogenous]]], use.names = FALSE)
}

# BIC setiap konstruk endogen (F-26): SSE dari skor baku, k = prediktor + 1.
# PLSc tidak punya SSE yang berasal dari skor, jadi kosong.
bic_values <- function(fit) {
  if (is_corrected(fit)) return(stats::setNames(rep(NA_real_, length(fit$r2)), names(fit$r2)))
  k <- colSums(fit$model$structure)[names(fit$r2)] + 1
  # R2 = 1 berarti tidak ada galat: logaritmanya tak hingga, jadi BIC dikosongkan.
  left <- ifelse(1 - fit$r2 > 1e-10, 1 - fit$r2, NA)
  fit$n * log(left * (fit$n - 1) / fit$n) + k * log(fit$n)
}

akaike_weights <- function(bic) {
  relative <- exp(-(bic - min(bic)) / 2)
  relative / sum(relative)
}

rival_folds <- function(fit) min(10, fit$n)
RIVAL_REPETITIONS <- 10

# CVPAT hanya sah bila kedua model memprediksi indikator yang sama.
predicts_same <- function(fit, other) {
  is.null(other$failed) && same_respondents(fit, other) && length(predicted_items(fit$model)) > 0 &&
    setequal(predicted_items(fit$model), predicted_items(other$model))
}

# Satu pekerjaan per pembanding dan ulangan, supaya dapat disebar.
rival_jobs <- function(fit, rivals) {
  able <- which(vapply(rivals$fits, function(other) predicts_same(fit, other), NA))
  if (!length(able)) return(NULL)
  data.frame(kind = "rival", chunk = seq_len(length(able) * RIVAL_REPETITIONS), size = 1,
             rival = rep(able, each = RIVAL_REPETITIONS), repetition = rep(seq_len(RIVAL_REPETITIONS), length(able)))
}

# Kuadrat galat satu ulangan sebagai satu baris, untuk prediksi dari konstruk
# eksogen lalu dari prediktor langsung; NA bila salah satu fold gagal.
rival_chunk <- function(job, fit, rivals, seed) {
  other <- rivals$fits[[job$rival]]
  plan <- fold_plan(other$n, rival_folds(fit), RIVAL_REPETITIONS, seed)
  error <- try_user(fold_errors(other, plan[[job$repetition]])[c("pls", "direct")])
  matrix(if (is.null(error)) NA_real_ else unlist(error)^2, nrow = 1)
}

rival_summary <- function(fit, rivals, jobs, draws, prediction) {
  if (is.null(rivals)) return(NULL)
  fits <- rivals$fits
  able <- vapply(fits, function(other) is.null(other$failed) && same_respondents(fit, other), NA)
  shared <- lapply(fits, function(other) if (is.null(other$failed)) shared_targets(fit, other) else character(0))
  same <- vapply(fits, function(other) predicts_same(fit, other), NA)
  bic <- if (!is_corrected(fit)) bic_table(fit, fits[able], shared[able], rivals$name)
  cvpat <- if (!is.null(prediction)) do.call(rbind, lapply(unique(jobs$rival), function(k) {
    squared <- draws[jobs$rival == k]
    if (anyNA(unlist(squared))) return(NULL)
    cbind(rival = names(fits)[k], rival_cvpat(prediction, fit, fits[[k]], squared))
  }))
  list(name = rivals$name, models = names(fits), bic = bic, cvpat = cvpat, corrected = is_corrected(fit),
       refused = Filter(Negate(is.null), Map(function(other, targets) refusal(fit, other, targets), fits, shared)),
       renamed = if (!is_corrected(fit)) names(fits)[able & lengths(shared) == 0 & same],
       untested = setdiff(names(fits)[able & (lengths(shared) > 0 | same)], cvpat$rival))
}

bic_table <- function(fit, fits, shared, name) {
  values <- bic_values(fit)
  rows <- lapply(names(values), function(target) {
    with_target <- vapply(shared, function(names) target %in% names, NA)
    if (!any(with_target)) return(NULL)
    all <- c(list(fit), fits[with_target])
    bic <- vapply(all, function(other) bic_values(other)[[target]], 0)
    data.frame(construct = target, model = c(name, names(fits)[with_target]),
               predictors = vapply(all, function(other) sum(other$model$structure[, target]), 0),
               r2_adjusted = vapply(all, function(other) adjusted_r2(other)[[target]], 0),
               bic = bic, delta = bic - min(bic), weight = akaike_weights(bic))
  })
  do.call(rbind, rows)
}

# Konstruk yang sekaligus tujuan dan prediktor. Tanpa mediator, kedua cara
# memprediksi memberi angka yang sama.
has_mediator <- function(model) any(model$inner[model$endogenous, ] > 0)

# Galat model utama dan pembanding memakai pembagian fold yang sama.
rival_cvpat <- function(prediction, fit, other, squared) {
  target <- prediction_targets(other$model)
  methods <- c(exogenous = "pls", direct = if (has_mediator(fit$model) || has_mediator(other$model)) "direct")
  total <- array(Reduce(`+`, squared), c(other$n, length(target), 2), list(NULL, target, c("pls", "direct")))
  do.call(rbind, lapply(names(methods), function(from) {
    method <- methods[[from]]
    loss <- standard_loss(matrix(total[, , method], other$n, dimnames = list(NULL, target)), other$raw[, target, drop = FALSE], RIVAL_REPETITIONS)
    table <- cvpat_rows(attr(prediction, "losses")[[method]], loss[, prediction$indicator, drop = FALSE], prediction$construct)
    names(table)[2:3] <- c("loss_first", "loss_second")
    cbind(from = from, table)
  }))
}

# Alasan pembanding tidak ikut dibandingkan, dalam kedua bahasa; NULL bila ikut.
refusal <- function(fit, other, targets) {
  if (!is.null(other$failed)) return(other$failed)
  if (!same_respondents(fit, other)) {
    return(list(en = "It uses other respondents, because other indicators have missing values. Use mean replacement, or the same indicators in both models.",
                id = "Respondennya berbeda karena missing value-nya ada di indikator lain. Pakai mean replacement, atau indikator yang sama di kedua model."))
  }
  if (!length(targets) && !predicts_same(fit, other)) {
    return(list(en = "It has no target construct with the same name and the same indicators as in the current model.",
                id = "Tidak ada konstruk tujuan yang nama dan indikatornya sama dengan di model sekarang."))
  }
  NULL
}
