#!/bin/bash
# #155·#156 시안을 PNG로 찍는다: bash docs/screenshots/v2.9/mock-155-156/render.sh [155|156|156-skip|155-dayfix ...]
# 1) ../mock-149-150-152/tokens.css를 src/ui/tokens.ts에서 다시 만든다  2) 헤드리스 Chrome으로 HTML 높이를 재고 찍는다
# 글꼴은 레포의 assets/fonts(나눔스퀘어라운드, #152 RF1)를 읽는다 — 받을 것이 없다
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../../.." && pwd)"
OUT="$ROOT/docs/screenshots/v2.9"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
(cd "$ROOT" && npx tsx "$HERE/../mock-149-150-152/tokens.ts")
shot() { # $1 html  $2 png  $3 폭  [$4 쿼리]
  local url="file://$HERE/$1${4:+?$4}"
  local h
  h=$("$CHROME" --headless=new --disable-gpu --allow-file-access-from-files --virtual-time-budget=4000 --window-size="$3,1000" --dump-dom "$url" 2>/dev/null | sed -n 's/.*data-height="\([0-9]*\)".*/\1/p' | head -1)
  "$CHROME" --headless=new --disable-gpu --allow-file-access-from-files --hide-scrollbars --virtual-time-budget=4000 --force-device-scale-factor=1.5 \
    --window-size="$3,${h:-3000}" --screenshot="$OUT/$2" "$url" 2>/dev/null
  echo "$2 ${3}x${h:-?}"
}
for n in "${@:-155 156}"; do
  case $n in
    155) shot free-155.html compare-155-free.png 2120; shot free-155.html compare-155-free-dark.png 2120 scheme=dark ;;
    156) shot history-156.html compare-156-history.png 2120; shot history-156.html compare-156-history-dark.png 2120 scheme=dark ;;
    155-dayfix) shot history-156.html compare-155-dayfix.png 760 part=free; shot history-156.html compare-155-dayfix-dark.png 760 'part=free&scheme=dark' ;;
    156-skip) shot history-156.html compare-156-skipped.png 520 part=skip; shot history-156.html compare-156-skipped-dark.png 520 'part=skip&scheme=dark' ;;
  esac
done
