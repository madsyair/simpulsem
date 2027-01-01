#!/bin/sh
# Merakit gambar TikZ menjadi PDF (untuk PDF) dan PNG (untuk Word).
cd "$(dirname "$0")/gambar" || exit 1
for f in *.tex; do [ "$f" = gaya.tex ] && continue; n=${f%.tex}
  xelatex -interaction=nonstopmode -halt-on-error "$f" > "/tmp/$n.log" 2>&1 || { echo "GAGAL $n"; grep -A3 "^!" "/tmp/$n.log"; }
  pdftoppm -r 220 -png -singlefile "$n.pdf" "$n"; done
rm -f ./*.aux ./*.log
