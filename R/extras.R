# Analisis tambahan yang punya sampel ulangnya sendiri: NCA (F-21) dan
# redundancy analysis (F-23). Pekerjaannya dapat disebar seperti bootstrap.
EXTRA_KINDS <- c("nca", "redundancy")

extra_jobs <- function(fit, settings) {
  if (!is_usable(fit)) return(job_table(character(0), 0))
  permute <- nca_wanted(settings) && is.null(nca_reason(fit)) && nrow(nca_pairs(fit)$table) > 0
  rbind(
    if (permute) job_table("nca", max(NCA_PERMUTATIONS, settings$bootstrap)),
    if (length(fit$model$globals)) job_table("redundancy", settings$bootstrap)
  ) %||% job_table(character(0), 0)
}

extra_job <- function(job, fit, settings) {
  stream <- job$chunk + STREAM_GAP * (length(JOB_KINDS) + match(job$kind, EXTRA_KINDS) - 1)
  switch(job$kind,
    nca = nca_chunk(fit, settings, stream, job$size, settings$seed),
    redundancy = redundancy_chunk(fit, stream, job$size, settings$seed)
  )
}

summarise_extras <- function(fit, settings, jobs, draws) {
  of_kind <- function(kind) do.call(rbind, draws[jobs$kind == kind])
  ipma <- ipma_analysis(fit, settings$ipma, settings$scales)
  nca <- if (is_usable(fit) && nca_wanted(settings)) {
    reason <- nca_reason(fit)
    if (is.null(reason)) nca_summary(fit, settings, of_kind("nca"), ipma) else list(reason = TRUE)
  }
  list(
    ipma = ipma, ipma_scale = settings$ipma, nca = nca, nca_target = settings$nca_target, copula = copula_wanted(settings),
    redundancy = if (is_usable(fit) && length(fit$model$globals)) redundancy_summary(fit, settings, of_kind("redundancy"))
  )
}

run_extras <- function(fit, settings, cores = 1) {
  jobs <- extra_jobs(fit, settings)
  draws <- run_parallel(seq_len(nrow(jobs)), function(k) extra_job(jobs[k, ], fit, settings), cores)
  summarise_extras(fit, settings, jobs, draws)
}
