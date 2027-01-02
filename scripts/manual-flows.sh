#!/bin/sh
# Merakit gambar alur manual (TikZ) menjadi SVG dalam dua bahasa di app/manual/.
# Perlu xelatex dan pdftocairo. Jalankan setelah mengubah scripts/manual-flows/*.tex: sh scripts/manual-flows.sh
set -e
akar=$(cd "$(dirname "$0")/.." && pwd)
kerja=$(mktemp -d)
trap 'rm -rf "$kerja"' EXIT
cp "$akar"/scripts/manual-flows/*.tex "$kerja"
cd "$kerja"
for f in flow-*.tex; do for b in en id; do
  n=${f%.tex}-$b
  xelatex -interaction=nonstopmode -halt-on-error -jobname="$n" "\def\bahasa{$b}\input{$f}" > "$n.out" 2>&1 || { echo "GAGAL $n"; grep -A3 '^!' "$n.out"; exit 1; }
  pdftocairo -svg "$n.pdf" "$akar/app/manual/$b/${f%.tex}.svg"
done; done
