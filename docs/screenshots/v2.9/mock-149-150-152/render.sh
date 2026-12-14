#!/bin/bash
# 시안을 PNG로 찍는다: bash docs/screenshots/v2.9/mock-149-150-152/render.sh [149|150|152|152r ...]
# 1) tokens.css를 src/ui/tokens.ts에서 다시 만든다  2) #152는 Wanted Sans를 공식 배포처에서 임시 폴더로 받는다(레포에 넣지 않는다)
# 3) 헤드리스 Chrome으로 HTML 높이를 재고 찍는다
# 152r) 한글까지 둥근 글꼴 후보 넷(PLAN v2.9 23.3)을 임시 폴더로 받는다 — 나눔스퀘어라운드·티머니 둥근바람은 공식 배포처,
#       Resource Han Rounded는 공식 GitHub 릴리스, 학교안심 둥근미소는 KERIS가 자동 받기 주소를 주지 않아 GitHub fonts-archive 미러
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../../.." && pwd)"
OUT="$ROOT/docs/screenshots/v2.9"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
FONTS="${WANTED_SANS_DIR:-${TMPDIR:-/tmp}/wanted-sans-1.0.3}"
RFONTS="${ROUND_FONTS_DIR:-${TMPDIR:-/tmp}/round-fonts-152}"
round_fonts() {
  [ -f "$RFONTS/ResourceHanRoundedKR-Heavy.ttf" ] && return
  mkdir -p "$RFONTS/dl" && cd "$RFONTS/dl"
  curl -sL -o nsr.zip https://hangeul.naver.com/hangeul_static/webfont/zips/nanum-square-round.zip
  unzip -q -o -j nsr.zip 'NanumSquareRoundOTF*.otf' -d "$RFONTS"
  curl -sL -o tm.zip 'https://www.tmoney.co.kr/aeb/common/common/frontFileDownload.dev?fileNm=TmoneyRoundWind.zip'
  python3 -I -c 'import sys, zipfile, os
z = zipfile.ZipFile(sys.argv[1])
for i in z.infolist():
    b = os.path.basename(i.filename)
    if b.startswith("TmoneyRoundWind") and b.endswith(".otf"): open(os.path.join(sys.argv[2], b), "wb").write(z.read(i))' tm.zip "$RFONTS"
  for w in R B; do gh api "repos/fonts-archive/HakgyoansimDunggeunmiso/contents/HakgyoansimDunggeunmiso-$w.otf" -H 'Accept: application/vnd.github.raw' > "$RFONTS/HakgyoansimDunggeunmiso-$w.otf"; done
  gh release download v0.990 -R CyanoHao/Resource-Han-Rounded -p 'RHR-KR-0.990.7z' --clobber
  bsdtar -xf RHR-KR-0.990.7z -C "$RFONTS" ResourceHanRoundedKR-Regular.ttf ResourceHanRoundedKR-Bold.ttf ResourceHanRoundedKR-Heavy.ttf
  cd "$HERE"
}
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
    152r) round_fonts; shot round-152.html compare-152-round.png 2200 "rfonts=file://$RFONTS/"; shot round-152.html compare-152-round-dark.png 2200 "rfonts=file://$RFONTS/&scheme=dark" ;;
  esac
done
