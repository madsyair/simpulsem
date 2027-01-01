# Koreksi atenuasi PLSc: korelasi antarkonstruk (F-05), lalu higher-order
# construct dan hasil kali skor (F-29).

# Korelasi terkoreksi di atas 1 berarti solusi tidak wajar dan dilaporkan, bukan
# dipotong diam-diam. `quality` adalah reliabilitas setiap skor konstruk; 1 bila
# skornya dianggap tanpa galat (formatif atau satu indikator).
correct_attenuation <- function(r, weights, loadings, reliability, model, lower = NULL) {
  if (any(!is.finite(reliability) | reliability <= 0)) {
    stop_user(say("PLSc cannot be used: rho_A is inadmissible for ", "PLSc tidak dapat dipakai: nilai rho_A tidak layak (inadmissible) pada "),
              quote_list(names(reliability)[!is.finite(reliability) | reliability <= 0]), ".")
  }
  quality <- stats::setNames(rep(1, length(model$constructs)), model$constructs)
  quality[names(reliability)] <- reliability
  reported <- weights
  for (name in names(reliability)) {
    rows <- model$block[[name]]
    w <- weights[rows, name]
    # Komponen higher-order construct juga berupa skor bergalat.
    loadings[rows, name] <- w * sqrt(quality[[name]]) / sum(w^2) / sqrt(part_quality(model$item[rows], lower))
  }
  for (name in composite_orders(model, lower)) {
    order <- consistent_composite(name, model$indicators[[name]], r, weights[, name], lower)
    weights[order$parts, name] <- order$score_weights
    reported[order$parts, name] <- order$weights
    loadings[order$parts, name] <- order$loadings
    quality[[name]] <- order$quality
  }
  correlation <- crossprod(weights, r %*% weights) / sqrt(tcrossprod(quality))
  diag(correlation) <- 1
  list(loadings = loadings, correlation = correlation, quality = quality, weights = weights, reported = reported)
}

# Higher-order construct formatif (Van Riel dkk., 2017). Weight-nya dihitung dari
# korelasi laten komponennya. Skornya disusun ulang dengan weight itu: bila weight
# Mode B dari skor bergalat dipakai apa adanya, jalurnya bias ketika reliabilitas
# komponennya berbeda-beda. Simpangan skornya kemudian menentukan reliabilitasnya.
consistent_composite <- function(name, parts, r, weights, lower) {
  known <- part_quality(parts, lower)
  latent <- r[parts, parts, drop = FALSE] / sqrt(tcrossprod(known))
  diag(latent) <- 1
  toward <- drop(r[parts, parts, drop = FALSE] %*% weights[parts]) / sqrt(known)
  value <- solve_user(latent, toward, say("The components of \"%s\" are perfectly collinear.", "Komponen \"%s\" mengalami multikolinearitas sempurna.", name))
  size <- sum(value * toward)
  if (size <= 0) {
    stop_user(say("PLSc cannot be used: the corrected correlations among the components of this higher-order construct are impossible: ",
                  "PLSc tidak dapat dipakai: korelasi terkoreksi antarkomponen higher-order construct ini tidak mungkin: "), quote_list(name), ".")
  }
  exact <- drop(value) / sqrt(size)
  score <- exact / sqrt(known)
  spread <- sum(score * (r[parts, parts, drop = FALSE] %*% score))
  list(parts = parts, weights = exact, loadings = drop(latent %*% exact), score_weights = score / sqrt(spread), quality = 1 / spread)
}

# Reliabilitas skor komponen; indikator biasa bernilai 1.
part_quality <- function(items, lower) {
  known <- lower$quality[items] %||% rep(NA, length(items))
  ifelse(is.na(known), 1, known)
}

# Higher-order construct formatif: skornya membawa galat dari komponennya.
composite_orders <- function(model, lower) {
  if (is.null(lower)) return(character(0))
  formative <- model$constructs[model$mode == "formative"]
  Filter(function(name) any(model$indicators[[name]] %in% lower$model$constructs), formative)
}

# Skor baku y = sqrt(q) eta + galat. Untuk galat yang bebas, rata-rata hasil kali
# polinom ini sama dengan momen eta: pangkat 1 dan 2 berlaku umum, pangkat 3 dan 4
# memerlukan galat dengan momen ketiga dan keempat seperti distribusi normal.
latent_power <- function(y, quality, power) {
  noise <- 1 - quality
  value <- switch(power, y, y^2 - noise, y^3 - 3 * noise * y, y^4 - 6 * noise * y^2 + 3 * noise^2)
  value / quality^(power / 2)
}

# Korelasi, simpangan baku, dan rerata laten semua konstruk beserta hasil kalinya.
latent_products <- function(fit, scores, terms) {
  # Momen memakai pembagi n; koefisien dikembalikan ke skor berpembagi n - 1.
  rescale <- sqrt(fit$n / (fit$n - 1))
  scores <- scores * rescale
  factors <- lapply(seq_len(nrow(terms)), function(k) as.character(stats::na.omit(unlist(terms[k, c("predictor", "moderator", "second")]))))
  powers <- new.env()
  power_of <- function(name, count) {
    key <- paste(count, name)
    if (is.null(powers[[key]])) powers[[key]] <- latent_power(scores[, name], fit$quality[[name]], count)
    powers[[key]]
  }
  moment <- function(names) {
    count <- table(names)
    mean(Reduce(`*`, Map(power_of, names(count), as.integer(count))))
  }
  means <- vapply(factors, moment, 0)
  nodes <- fit$model$nodes
  constructs <- colnames(scores)
  covariance <- matrix(0, length(nodes), length(nodes), dimnames = list(nodes, nodes))
  covariance[constructs, constructs] <- fit$correlation
  for (k in seq_along(factors)) {
    term <- terms$term[k]
    covariance[term, constructs] <- covariance[constructs, term] <- vapply(constructs, function(name) moment(c(factors[[k]], name)), 0)
    for (j in seq_len(k)) covariance[term, terms$term[j]] <- covariance[terms$term[j], term] <- moment(c(factors[[k]], factors[[j]])) - means[k] * means[j]
  }
  variance <- diag(covariance)[terms$term]
  if (any(variance <= 0)) {
    stop_user(say("PLSc cannot be used: after the correction this interaction has no positive variance: ",
                  "PLSc tidak dapat dipakai: setelah dikoreksi, varians interaksi ini tidak positif: "), quote_list(terms$term[variance <= 0]))
  }
  size <- lengths(factors)
  list(correlation = stats::cov2cor(covariance), spread = sqrt(variance) / rescale^(size - 1), mean = stats::setNames(means / rescale^size, terms$term))
}
