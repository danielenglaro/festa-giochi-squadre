#!/usr/bin/env bash
# Crea assets/audio/<squadra>_contrario.mp3 da <squadra>_originale.* (serve ffmpeg: brew install ffmpeg).
set -euo pipefail
cd "$(dirname "$0")/../assets/audio"
for f in *_originale.*; do
  [ -e "$f" ] || continue
  out="${f%%_originale.*}_contrario.mp3"
  ffmpeg -loglevel error -y -i "$f" -af areverse "$out"
  echo "✓ $out"
done
