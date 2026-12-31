#!/bin/sh
folder=$(cd "$(dirname "$0")" && pwd)
PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
if ! command -v Rscript >/dev/null 2>&1; then
  echo "R belum terpasang. Lihat https://cran.r-project.org"
  exit 1
fi
exec Rscript "$folder/luncurkan.R" "$folder"
