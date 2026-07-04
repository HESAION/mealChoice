#!/bin/bash
# Оптимизация картинок для Mealio: JPG/PNG -> WebP 800px (q=72).
#
# Использование:
#   1. Положите исходные фото (jpg/png) в images/_originals/
#      или images/combinations/_originals/ — имя файла = id блюда/сочетания.
#   2. Запустите: ./optimize-images.sh
#   3. Рядом появятся оптимизированные <id>.webp, которые использует приложение.
#
# Требуется cwebp: brew install webp

set -e
cd "$(dirname "$0")"

convert_dir() {
  local src_dir="$1" out_dir="$2"
  [ -d "$src_dir" ] || return 0
  for f in "$src_dir"/*.jpg "$src_dir"/*.jpeg "$src_dir"/*.png; do
    [ -e "$f" ] || continue
    local name
    name=$(basename "$f")
    name="${name%.*}"
    cwebp -quiet -q 72 -resize 800 0 "$f" -o "$out_dir/$name.webp"
    echo "ok: $out_dir/$name.webp"
  done
}

convert_dir "images/_originals" "images"
convert_dir "images/combinations/_originals" "images/combinations"

echo "---"
echo "Рабочие webp: $(du -ch images/*.webp 2>/dev/null | tail -1 | cut -f1) (блюда), $(du -ch images/combinations/*.webp 2>/dev/null | tail -1 | cut -f1) (сочетания)"
