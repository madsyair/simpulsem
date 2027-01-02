# Ambang evaluasi. Sumber: Cohen (1988), Hair dkk. (2019, 2022), Henseler dkk.
# (2015), Kock (2015), Kock dan Hadaya (2018), Shmueli dkk. (2019), Zhao dkk. (2010).
# Ambang adalah pedoman, bukan hukum. Kalimat penilaian selalu dibentuk dari
# konstanta ini supaya angka dan teks tidak pernah berbeda.
LOADING_GOOD <- 0.708
LOADING_WEAK <- 0.4
LOADING_KEEP <- 0.5
RELIABILITY_GOOD <- 0.7
RELIABILITY_POOR <- 0.6
RELIABILITY_REDUNDANT <- 0.95
AVE_GOOD <- 0.5
HTMT_STRICT <- 0.85
HTMT_LOOSE <- 0.9
HTMT_WIDE <- 1.5 # buatan sendiri: korelasi sejati tidak melebihi 1, jadi batas setinggi ini tanda indikator lemah
# Redundancy analysis: menjelaskan paling sedikit separuh varians pertanyaan global.
REDUNDANCY_GOOD <- 0.708
REDUNDANCY_ADJUSTED <- 0.5
VIF_IDEAL <- 3
VIF_LIMIT <- 5
# Pedoman Kock (2015) untuk full collinearity VIF pada skor komposit.
VIF_COMMON_METHOD <- 3.3
LINEARITY_ALPHA <- 0.05
# Batas skewness dan excess kurtosis yang ditampilkan SmartPLS 4; hanya informasi.
LARGE_SHAPE <- 2
F2_SMALL <- 0.02
F2_MEDIUM <- 0.15
F2_LARGE <- 0.35
SRMR_GUIDE <- 0.08
MISSING_SHARE <- 0.05
BAD_DRAW_SHARE <- 0.05
FLIP_SHARE <- 0.05
# Ambang sendiri, bukan dari literatur: di bawahnya dua komposit berbagi kurang
# dari dua pertiga varians, tetapi masih lolos uji MICOM.
WEAK_COMPOSITION <- 0.8
CVPAT_ALPHA <- 0.05
# Selisih BIC di bawah 2 tidak cukup untuk membedakan dua model (Raftery, 1995).
BIC_CLOSE <- 2
RECOMMENDED_SAMPLES <- 5000
POWER <- 0.8
# Pedoman effect size khusus interaksi (Kenny, 2018), yang lazimnya jauh lebih kecil.
# Uji interaksi 5% dua sisi dengan power 80% memerlukan f2 sekitar THREE_WAY_POWER / (n - 8);
# 8 adalah banyaknya koefisien persamaan tiga arah (A-28).
THREE_WAY_POWER <- 7.85
# Ambang sendiri: sudut (W, Z) hampir kosong bila kurang dari 2% responden berada
# lebih dari 0,5 SD dari rata-rata ke arah sudut itu pada kedua moderatornya.
THREE_WAY_CORNER <- 0.02
THREE_WAY_NEAR <- 0.5
F2_INTERACTION <- c(small = 0.005, medium = 0.01, large = 0.025)

# Status satu nilai: "" (tidak perlu ditinjau), "warn", atau "bad". Kalimat
# temuan dan tanda di sel tabel memakai fungsi yang sama, jadi tidak berbeda.
low_status <- function(x, good, poor = -Inf) {
  ifelse(is.na(x) | x >= good, "", ifelse(x < poor, "bad", "warn"))
}

loading_status <- function(x) low_status(x, LOADING_GOOD, LOADING_WEAK)

rho_status <- function(x, limit) {
  status <- low_status(x, RELIABILITY_GOOD, RELIABILITY_POOR)
  ifelse(!is.na(x) & x > limit, "warn", status)
}

vif_status <- function(x) ifelse(is.na(x) | x < VIF_IDEAL, "", ifelse(x >= VIF_LIMIT, "bad", "warn"))

htmt_status <- function(x, upper = x) {
  ifelse(x >= HTMT_LOOSE, "bad", ifelse(x >= HTMT_STRICT | upper >= HTMT_LOOSE, "warn", ""))
}

includes_zero <- function(table) table$lower <= 0 & table$upper >= 0

finding <- function(status, title, text, table = NULL) {
  list(status = status, title = title, text = text, table = table)
}

# Garis batas NCA yang dapat dipilih (F-21).
NCA_CEILINGS <- c("none", "ce_fdh", "cr_fdh")
