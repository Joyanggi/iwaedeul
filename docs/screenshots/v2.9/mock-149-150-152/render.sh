#!/bin/bash
# 시안을 PNG로 찍는다: bash docs/screenshots/v2.9/mock-149-150-152/render.sh [149|150|152 ...]
# 1) tokens.css를 src/ui/tokens.ts에서 다시 만든다  2) #152는 Wanted Sans를 공식 배포처에서 임시 폴더로 받는다(레포에 넣지 않는다)
# 3) 헤드리스 Chrome으로 HTML 높이를 재고 찍는다
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../../.." && pwd)"
OUT="$ROOT/docs/screenshots/v2.9"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
FONTS="${WANTED_SANS_DIR:-${TMPDIR:-/tmp}/wanted-sans-1.0.3}"
(cd "$ROOT" && npx tsx "$HERE/tokens.ts")
if [[ " $* " == *" 152 "* || $# -eq 0 ]] && [ ! -f "$FONTS/otf/WantedSans-Regular.otf" ]; then
  mkdir -p "$FONTS" && gh release download v1.0.3 -R wanteddev/wanted-sans -p 'WantedSans-1.0.3.zip' -D "$FONTS" --clobber
  unzip -q -o "$FONTS/WantedSans-1.0.3.zip" -d "$FONTS"
fi
shot() { # $1 html  $2 png  $3 폭  [$4 덧붙일 쿼리]
  local url="file://$HERE/$1?fonts=file://$FONTS/otf/${4:+&$4}"
  local h
  h=$("$CHROME" --headless=new --disable-gpu --allow-file-access-from-files --virtual-time-budget=4000 --window-size="$3,1000" --dump-dom "$url" 2>/dev/null | sed -n 's/.*data-height="\([0-9]*\)".*/\1/p' | head -1)
  "$CHROME" --headless=new --disable-gpu --allow-file-access-from-files --hide-scrollbars --virtual-time-budget=4000 --force-device-scale-factor=1.5 \
    --window-size="$3,${h:-3000}" --screenshot="$OUT/$2" "$url" 2>/dev/null
  echo "$2 ${3}x${h:-?}"
}
for n in "${@:-149 150 152}"; do
  case $n in
    149) shot sheet-149.html compare-149-sheet.png 2240 ;;
    150) shot plans-150.html compare-150-plans.png 2080; shot result-150.html compare-150-result.png 1800 ;;
    152) shot font-152.html compare-152-font.png 1390; shot font-152.html compare-152-font-dark.png 1390 scheme=dark ;;
  esac
done
