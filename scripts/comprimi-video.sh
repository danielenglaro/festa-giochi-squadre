#!/bin/sh
# Comprime un video dei giochi per la TV (720p, niente audio, ~1,5 Mbit/s) senza installare nulla.
#   sh scripts/comprimi-video.sh video-originali/04.mov percorso
# → public/video/percorso.mp4 (poi nel gioco: video: "/video/percorso.mp4").
set -e
[ $# -eq 2 ] || { echo "uso: sh scripts/comprimi-video.sh <video originale> <id del gioco>"; exit 1; }
bin="${TMPDIR:-/tmp}/comprimi-video"
dir=$(dirname "$0")
[ "$bin" -nt "$dir/comprimi-video.swift" ] || swiftc -O "$dir/comprimi-video.swift" -o "$bin" 2>/dev/null
mkdir -p public/video
"$bin" "$1" "public/video/$2.mp4" "${KBPS:-1500}"
rm -f public/video/"$2".mp4.sb-* 2>/dev/null || true
ls -lh "public/video/$2.mp4"
