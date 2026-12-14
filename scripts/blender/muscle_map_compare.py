"""Issue #141 comparison sheets, composed from baked layers the way MuscleMap.tsx does (tint = CSS mask + colour).

    python3 scripts/blender/muscle_map_compare.py <flat_dir> <out_dir>

<flat_dir> is the output of muscle_map_flat.py; the current B1 layers come from assets/muscle-map. Writes
compare-musclemap-141.png (pictures x colours) and compare-musclemap-141-card.png (today card before/after) with
headless Chrome. Standard library only. Theme values are copied from src/ui/tokens.ts (2026-12-14).
"""
import base64
import os
import subprocess
import sys
import tempfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
THEME = {  # bgBody, bgCard, bgSurface, muscleBase, textPrimary, textSecondary, accent.fill, accent.soft, accent.text
    'light': dict(body='#F2F4F8', card='#FFFFFF', surface='#EBEEF4', base='#C4C8D1', text='#14161B', sub='#5A5F6B',
                  accent='#2763EE', soft='#E6EEFF', atext='#1F55D6'),
    'dark': dict(body='#0E0F13', card='#1A1B21', surface='#26282F', base='#D3D4DA', text='#F4F5F8', sub='#A3A7B3',
                 accent='#2763EE', soft='#2763EE38', atext='#8CB2FF'),
}
PALETTES = {  # 회복 중, 방금 (회복됨 = muscleBase, 칠하지 않는다)
    'now': ('지금 색', '#2A8FB0', '#4A3FA6'),
    'red': ('빨강', '#EE7B22', '#C0262E'),
}
STAGES = ('회복됨', '회복 중', '방금')
# 같은 예시 데이터: 광배(등)·이두 = 방금(3), 가슴 = 회복 중(2), 나머지 = 회복됨(0) — regionLevels가 이 세 부위 이름에서 내는 값
LEVELS = {'lats': 3, 'biceps': 3, 'chest': 2}
CHIPS = [('광배', '방금'), ('이두', '방금'), ('가슴', '회복 중')]  # muscleRecovery 순서(덜 회복된 것 먼저)
REGIONS = {  # muscleMapAssets.ts 순서
    'front': ['adductors', 'biceps', 'calves', 'chest', 'core', 'forearms', 'frontShoulders', 'quads', 'shoulders',
              'triceps', 'upperBack', 'upperChest'],
    'back': ['adductors', 'calves', 'forearms', 'hamstrings', 'hips', 'lats', 'lowerBack', 'rearShoulders', 'shoulders',
             'triceps', 'upperBack'],
}
PICTURES = {  # key: (이름, 한 줄, 몸 층, 부위 층 접미사, 입체 그늘·빛)
    'B1': ('지금 B1', '돌출·베벨 입체', 'body', '', True),
    'A': ('A 평면', '부위 색만, 몸은 옅은 회색', 'body', '', False),
    'B': ('B 평면 + 번짐', 'A에 열화상 번짐', 'body', '-glow', False),
    'C': ('C 실루엣 + 번짐', '근육 선을 지운 몸에 번짐', 'silhouette', '-glowS', False),
}
# 색약 흉내(Machado 2009, 심한 정도 1.0) — feColorMatrix는 linearRGB에서 곱한다
CVD = {
    'deut': '0.367322 0.860646 -0.227968 0 0 0.280085 0.672501 0.047413 0 0 -0.011820 0.042940 0.968881 0 0 0 0 0 1 0',
    'prot': '0.152286 1.052583 -0.204868 0 0 0.114503 0.786281 0.099216 0 0 -0.003882 -0.048116 1.051998 0 0 0 0 0 1 0',
}


def luminance(hex_):
    def lin(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = (int(hex_[i:i + 2], 16) for i in (1, 3, 5))
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)


def ratio(a, b):
    hi, lo = sorted((luminance(a), luminance(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


assert round(ratio('#000000', '#FFFFFF'), 2) == 21.0 and round(ratio('#2A8FB0', '#4A3FA6'), 2) == 2.21  # 공식 자체 확인


def data_uri(path):
    with open(path, 'rb') as f:
        return 'data:image/png;base64,' + base64.b64encode(f.read()).decode()


class Layers:
    """Each PNG once as a CSS class, so a sheet that draws it 16 times stays small."""
    def __init__(self, flat_dir):
        self.flat, self.css = flat_dir, {}

    def cls(self, picture, name):
        key = f'{picture}-{name}'.replace(' ', '')
        if key not in self.css:
            folder = os.path.join(ROOT, 'assets', 'muscle-map') if picture == 'B1' else self.flat
            uri = data_uri(os.path.join(folder, f'{name}.png'))
            self.css[key] = f'.{key}{{-webkit-mask-image:url({uri});background-image:url({uri})}}'
        return key

    def style(self):
        return '\n'.join(self.css.values())


def figure(layers, picture, view, palette, theme, width):
    _, _, body, suffix, lit = PICTURES[picture]
    colors = (THEME[theme]['base'], *PALETTES[palette][1:])
    parts = [f'<div class="tint {layers.cls(picture, f"{view}-{body}")}" style="background-color:{THEME[theme]["base"]}"></div>']
    # 덜 회복된 단계를 위에(번짐이 겹칠 때 방금이 회복 중에 덮이지 않게), 같은 단계는 앱 순서
    order = sorted((r for r in REGIONS[view] if LEVELS.get(r)), key=lambda r: LEVELS[r])
    for region in order:
        color = colors[LEVELS[region] - 1]
        parts.append(f'<div class="tint {layers.cls(picture, f"{view}-{region}{suffix}")}" style="background-color:{color}"></div>')
    if lit:
        parts += [f'<div class="img {layers.cls(picture, f"{view}-{name}")}"></div>' for name in ('shade', 'light')]
    t = THEME[theme]
    return (f'<div class="figwrap"><div class="fig" style="width:{width}px;height:{width * 954 / 480:.1f}px">{"".join(parts)}</div>'
            f'<div class="foot" style="color:{t["sub"]}">{"뒤" if view == "back" else "앞"}</div></div>')


def pair(layers, picture, palette, theme, width):
    t = THEME[theme]
    return (f'<div class="pair" style="background:{t["surface"]}">'
            f'{figure(layers, picture, "front", palette, theme, width)}{figure(layers, picture, "back", palette, theme, width)}</div>')


def legend(palette, theme, title=True):
    t = THEME[theme]
    colors = (t['base'], *PALETTES[palette][1:])
    items = ''.join(f'<span class="li"><i style="background:{c}"></i>{s}</span>' for c, s in zip(colors, STAGES))
    head = f'<b>회복(추정)</b>' if title else ''
    return f'<div class="legend" style="color:{t["sub"]}">{head}{items}</div>'


BASE_CSS = """
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,'Apple SD Gothic Neo',sans-serif;background:#FAFAFB;color:#14161B;width:%dpx;height:%dpx;overflow:hidden}
.tint,.img{position:absolute;inset:0;-webkit-mask-size:100%% 100%%;background-size:100%% 100%%}
.tint{background-image:none!important}
.img{-webkit-mask-image:none!important}
.fig{position:relative}
.figwrap{display:flex;flex-direction:column;align-items:center;gap:4px}
.foot{font-size:12px}
.pair{display:flex;justify-content:space-evenly;border-radius:12px;padding:10px 0}
.legend{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:4px 10px;font-size:12px}
.legend b{font-weight:600}
.li{display:inline-flex;align-items:center;gap:4px}
.li i{display:inline-block;width:18px;height:8px;border-radius:4px}
"""


def art_sheet(layers):
    W, H = 1520, 1830
    fig = 124
    cols = [(p, th) for p in ('now', 'red') for th in ('light', 'dark')]
    head = ''.join(f'<div class="ch">{PALETTES[p][0]} · {"라이트" if th == "light" else "다크"}</div>' for p, th in cols)
    rows = []
    for key, (name, line, *_rest) in PICTURES.items():
        cells = []
        for p, th in cols:
            t = THEME[th]
            tag = f'{key} + {PALETTES[p][0]}' + (' (현상 유지)' if key == 'B1' and p == 'now' else '')
            cells.append(f'<div class="cell" style="background:{t["body"]}"><div class="card" style="background:{t["card"]}">'
                         f'<div class="tag" style="color:{t["text"]}">{tag}</div>{pair(layers, key, p, th, fig)}{legend(p, th)}</div></div>')
        rows.append(f'<div class="row"><div class="rh"><div class="rn">{name}</div><div class="rl">{line}</div></div>{"".join(cells)}</div>')
    swatch = color_section()
    css = BASE_CSS % (W, H) + """
h1{font-size:24px;font-weight:700}.sub{font-size:14px;color:#5A5F6B;margin-top:4px}
.wrap{padding:24px 28px}.grid{margin-top:16px;display:flex;flex-direction:column;gap:10px}
.row,.chead{display:grid;grid-template-columns:150px repeat(4,1fr);gap:10px}
.ch{font-size:14px;font-weight:600;text-align:center;padding:4px 0}
.rh{display:flex;flex-direction:column;justify-content:center;gap:4px}.rn{font-size:18px;font-weight:700}.rl{font-size:13px;color:#5A5F6B}
.cell{border-radius:14px;padding:8px}.card{border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:8px}
.tag{font-size:15px;font-weight:700}
"""
    body = (f'<div class="wrap"><h1>#141 근육 지도 그림 × 칠하는 색</h1>'
            f'<div class="sub">같은 데이터: 광배(등)·이두 = 방금, 가슴 = 회복 중, 나머지 = 회복됨. '
            f'층은 블렌더로 구운 흰 PNG(body-highlighter MIT 경로)에 앱과 같이 색을 입혀 겹쳤다. 칸 이름으로 고른다(예: "B + 빨강").</div>'
            f'<div class="grid"><div class="chead"><div></div>{head}</div>{"".join(rows)}</div>{swatch}</div>')
    return css, body, (W, H)


def color_section():
    blocks = []
    for key, (name, mid, hot) in PALETTES.items():
        rows = []
        for th in ('light', 'dark'):
            t = THEME[th]
            stages = (t['base'], mid, hot)
            sw = lambda flt: (f'<div class="sw" style="background:{t["card"]};filter:{flt}">' +  # noqa: E731
                              ''.join(f'<i style="background:{c}"></i>' for c in stages) + '</div>')
            nums = (f'회복 중↔몸 <b>{ratio(mid, t["base"]):.2f}</b> · 방금↔회복 중 <b>{ratio(hot, mid):.2f}</b> · '
                    f'방금↔몸 <b>{ratio(hot, t["base"]):.2f}</b> · 방금↔바탕 {ratio(hot, t["surface"]):.2f}')
            rows.append(f'<div class="cr"><div class="ct">{"라이트" if th == "light" else "다크"}</div>'
                        f'{sw("none")}{sw("url(#deut)")}{sw("url(#prot)")}{sw("grayscale(1)")}<div class="cn">{nums}</div></div>')
        lum = ' → '.join(f'{luminance(c):.2f}' for c in (THEME['light']['base'], mid, hot))
        blocks.append(f'<div class="cb"><div class="cbh">{name} <span>회복 중 {mid} · 방금 {hot} · 밝기(상대 휘도, 라이트) {lum}</span></div>'
                      f'<div class="cr chd"><div class="ct"></div><div>그대로</div><div>적록색약 흉내(녹색맹)</div><div>적록색약 흉내(적색맹)</div><div>흑백</div><div>대비(WCAG, 몸 = muscleBase)</div></div>'
                      f'{"".join(rows)}</div>')
    svg = ('<svg width="0" height="0" style="position:absolute"><filter id="deut"><feColorMatrix type="matrix" values="%s"/></filter>'
           '<filter id="prot"><feColorMatrix type="matrix" values="%s"/></filter></svg>' % (CVD['deut'], CVD['prot']))
    css = ('<style>.colors{margin-top:18px;display:grid;grid-template-columns:1fr 1fr;gap:14px}'
           '.cb{background:#fff;border:1px solid #E3E6ED;border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:6px}'
           '.cbh{font-size:16px;font-weight:700}.cbh span{font-size:12px;font-weight:400;color:#5A5F6B;margin-left:6px}'
           '.cr{display:grid;grid-template-columns:40px 72px 72px 72px 72px 1fr;gap:8px;align-items:center;font-size:12px}'
           '.chd{color:#5A5F6B;font-size:11px}.ct{font-weight:600}.cn{color:#14161B}'
           '.sw{display:flex;gap:3px;padding:5px;border-radius:8px}.sw i{flex:1;height:18px;border-radius:4px}</style>')
    note = ('<div class="note">대비는 단계 사이 밝기 차이(WCAG 상대 휘도 비)라 색을 못 가려도 남는다. '
            '지금 테스트 하한: 각 단계↔몸 ≥ 1.15(라이트)·1.3(다크), 이웃 단계 ≥ 1.5(palette.test.ts). 번짐(B·C)의 가장자리는 이 두 색 사이 중간색이다.</div>')
    return f'{svg}{css}<div class="colors">{"".join(blocks)}</div><style>.note{{font-size:12px;color:#5A5F6B;margin-top:8px}}</style>{note}'

REC = ('C', 'red')  # 설계자 추천 — 카드 시안에 쓴다. 사람이 다른 칸을 고르면 이 값만 바꿔 다시 찍는다


def part_icon(layers, picture, theme, color, size=52):
    """PartIcon 등(back) 자르기: 몸 층 + 광배·등 상부·허리 단단한 층(번짐 없이)을 회복 단계 색으로 — PartIcon.tsx CROP·ZOOM 그대로."""
    _, _, body, _, lit = PICTURES[picture]
    w = size * 1.3
    h = w * 954 / 480
    t = THEME[theme]
    parts = [f'<div class="tint {layers.cls(picture, f"back-{body}")}" style="background-color:{t["base"]}"></div>']
    parts += [f'<div class="tint {layers.cls(picture, f"back-{r}")}" style="background-color:{color}"></div>' for r in ('lats', 'upperBack', 'lowerBack')]
    if lit:
        parts += [f'<div class="img {layers.cls(picture, f"back-{n}")}"></div>' for n in ('shade', 'light')]
    return (f'<div style="width:{size}px;height:{size}px;border-radius:14px;overflow:hidden;position:relative;background:{t["surface"]};flex:none">'
            f'<div class="fig" style="position:absolute;width:{w:.1f}px;height:{h:.1f}px;left:{(size - w) / 2:.1f}px;top:{size / 2 - 0.3 * h:.1f}px">{"".join(parts)}</div></div>')


def today(layers, picture, palette, theme, merged):
    """오늘 탭 아래쪽: 근육 회복·오늘 식단 타일 → 근육 지도 카드 → 왜 이 운동이에요?"""
    t = THEME[theme]
    hot = PALETTES[palette][2]
    tile = (f'<div class="row2"><div class="sc" style="background:{t["card"]}"><div class="pn">'
            f'<div class="sh" style="color:{t["text"]}">근육 회복</div><div class="tr">{part_icon(layers, picture, theme, hot)}'
            f'<div class="sub" style="color:{t["text"]}">광배는 방금 운동했어요 외 2곳</div></div><div class="cap" style="color:{t["sub"]}">(추정)</div></div></div>'
            f'<div class="sc" style="background:{t["card"]}"><div class="pn"><div class="sh" style="color:{t["text"]}">오늘 식단</div>'
            f'<div style="font-size:28px;font-weight:700;color:{t["text"]}">1,240<span style="font-size:13px;font-weight:400;color:{t["sub"]}"> / 2,000 kcal</span></div></div></div></div>')
    seg = '' if merged else (f'<div class="gone"><div class="seg" style="background:{"#EBEEF4" if theme == "light" else "#2E3039"}">'
                             f'<span class="on" style="background:{t["card"]};color:{t["text"]}">회복</span><span style="color:{t["text"]}">이번 주 쓴 근육</span></div>'
                             f'</div><div class="gtag">↑ #141에서 빠짐 — 보기 하나</div>')
    chips = ''.join(f'<span class="chip" style="background:{t["soft"]};color:{t["atext"]}">{m} {st}</span>' for m, st in CHIPS)
    card = (f'<div class="sec"><div class="sect" style="color:{t["text"]}">근육 지도</div><div class="sc" style="background:{t["card"]}"><div class="pn">'
            f'{seg}{pair(layers, picture, palette, theme, 150)}<div class="chips">{chips}</div>{legend(palette, theme)}'
            f'<div class="fn" style="color:{t["sub"]}">세트 수와 지난 시간으로 어림한 추정이에요. 실제 회복은 사람마다 달라요.</div></div></div></div>')
    why = (f'<div class="why" style="color:{t["sub"]}"><span class="info" style="border-color:{t["sub"]}">i</span>왜 이 운동이에요?</div>')
    return f'<div class="phone" style="background:{t["body"]}">{tile}{card}{why}</div>'


def analysis(theme):
    """분석 › 한 주 요약의 부위 균형 카드(#145 모양 그대로) + 그 아래 별도 카드로 붙인 '부위별 세트와 목표'(V1)."""
    t = THEME[theme]
    part = {'chest': ('가슴', '#EE4F78', '#BD2652', '#FDE8EE'), 'back': ('등', '#7B5CF0', '#5F3FD6', '#EFEAFE'),
            'arms': ('팔', '#0E9DAB', '#0A7782', '#E0F6F8'), 'shoulders': ('어깨', '#DB7200', '#9E5500', '#FEF1E2')}
    share = [('chest', 39), ('back', 26), ('arms', 26), ('shoulders', 9)]  # 가슴 9·광배 6·이두 4.5 + 삼두 1.5·어깨 2세트
    bar = ''.join(f'<i style="flex:{p};background:{part[k][1]}"></i>' for k, p in share)
    badges = ''.join(f'<span class="badge" style="background:{part[k][3]};color:{part[k][2]}">{part[k][0]} {p}%</span>' for k, p in share)
    rows = [('가슴', '9/10세트', 2), ('광배', '6/10세트', 2), ('어깨', '2/8세트', 1), ('이두', '4.5/6세트', 2), ('삼두', '1.5/6세트', 1)]
    lr = ''.join(f'<div class="lr" style="border-color:{"#E3E6ED" if i < len(rows) - 1 else "transparent"}"><div><div class="lt" style="color:{t["text"]}">{m}</div>'
                 f'<div class="fn" style="color:{t["sub"]}">이번 주 {n}회</div></div><div class="lv" style="color:{t["sub"]}">{v}</div></div>'
                 for i, (m, v, n) in enumerate(rows))
    chev = f'<svg width="14" height="9" viewBox="0 0 14 9"><path d="M1 8 L7 2 L13 8" fill="none" stroke="{t["sub"]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    return (f'<div class="phone" style="background:{t["body"]}">'
            f'<div class="sc" style="background:{t["card"]}"><div class="pn"><div style="font-size:19px;font-weight:700;color:{t["text"]}">가슴 운동을 가장 많이 했어요</div>'
            f'<div class="pbar">{bar}</div><div class="chips" style="gap:6px">{badges}</div></div></div>'
            f'<div class="sc new" style="background:{t["card"]}"><div class="col"><div class="ct2" style="color:{t["text"]}">부위별 세트와 목표</div>{chev}</div>{lr}</div>'
            f'<div class="gtag2">V1: 오늘 탭 "이번 주 쓴 근육" 보기에서 옮김(문구·값 그대로)</div></div>')


CARD_CSS = """
.phone{width:390px;padding:16px 20px 20px;display:flex;flex-direction:column;gap:12px;border-radius:24px}
.row2{display:flex;gap:12px}.row2>.sc{flex:1}
.sc{border-radius:22px;overflow:hidden}.pn{padding:18px;display:flex;flex-direction:column;gap:12px}
.sh{font-size:15px;font-weight:600}.sub{font-size:15px;flex:1}.cap{font-size:12px}.fn{font-size:13px}
.tr{display:flex;align-items:center;gap:8px}
.sec{display:flex;flex-direction:column;gap:8px}.sect{font-size:19px;font-weight:700;padding:0 4px;letter-spacing:-0.2px}
.seg{display:flex;border-radius:9px;padding:2px;min-height:36px}.seg span{flex:1;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:500;border-radius:7px}
.seg .on{box-shadow:0 1px 3px #0000001F;font-weight:600}
.gone{position:relative;outline:2px dashed #E5484D;outline-offset:3px;border-radius:9px}
.gtag{color:#E5484D;font-size:12px;font-weight:700;margin-top:-4px}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chip{min-height:44px;display:inline-flex;align-items:center;padding:0 12px;border-radius:14px;font-size:13px;font-weight:600}
.why{align-self:center;min-height:44px;display:flex;align-items:center;gap:6px;font-size:15px}
.info{width:18px;height:18px;border:1.6px solid;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700}
.pbar{display:flex;gap:2px;height:12px;border-radius:999px;overflow:hidden}.pbar i{display:block}
.badge{min-height:28px;display:inline-flex;align-items:center;padding:2px 12px;border-radius:999px;font-size:13px;font-weight:600}
.col{display:flex;align-items:center;min-height:44px;padding:8px 8px 8px 16px}.ct2{flex:1;font-size:17px;font-weight:600}
.col svg{margin:0 15px}
.lr{display:flex;align-items:center;gap:12px;min-height:52px;padding:8px 16px;border-bottom:1px solid}.lr>div:first-child{flex:1}
.lt{font-size:17px}.lv{font-size:17px}
.new{outline:2px dashed #2763EE;outline-offset:3px}
.gtag2{font-size:12px;color:#1F55D6;font-weight:600;padding:0 4px}
.colh{font-size:15px;font-weight:700;margin-bottom:8px}.cols{display:flex;gap:18px;align-items:flex-start}
.tbl{margin-top:16px;border-collapse:collapse;font-size:13px;background:#fff}
.tbl td,.tbl th{border:1px solid #E3E6ED;padding:6px 10px;text-align:left;vertical-align:top}.tbl th{background:#F2F4F8}
"""


def card_sheet(layers):
    W, H = 1680, 1250
    pic, pal = REC
    cols = [(f'지금 (B1 + 지금 색, 회복 보기)', today(layers, 'B1', 'now', 'light', False)),
            (f'합친 카드 · {pic} + {PALETTES[pal][0]} · 라이트', today(layers, pic, pal, 'light', True)),
            (f'합친 카드 · {pic} + {PALETTES[pal][0]} · 다크', today(layers, pic, pal, 'dark', True)),
            ('분석 › 한 주 요약 · 부위 균형 + 목록(V1)', analysis('light'))]
    body = ''.join(f'<div><div class="colh">{h}</div>{c}</div>' for h, c in cols)
    moves = [('회복 보기: 지도·칩·범례 "회복(추정)"·각주', '그대로 — 합친 지도가 이것이다'),
             ('보기 바꾸는 칸 [회복 | 이번 주 쓴 근육]', '없앤다'),
             ('이번 주 쓴 근육: 지도 열 색(세트 많을수록 진함)·범례 "0세트 … n세트"', '분석 › 부위 균형 막대·칩(부위 묶음 %) — 그림 대신 막대'),
             ('이번 주 쓴 근육: 세트 많은 3곳 칩 "가슴 9세트" + "주간 목표 10세트 중 9세트 · 2회 운동"', '분석 › 부위별 세트와 목표 목록(V1) — 같은 값이 줄마다'),
             ('이번 주 쓴 근육: 접기 "부위별 세트와 목표"(세트/목표 · 이번 주 N회)', '분석 › 부위 균형 카드 바로 아래 같은 접기(V1) — 문구·값 그대로'),
             ('근육 회복 타일(부위 미니 그림 + 문장 + "(추정)")·"왜 이 운동이에요?"', '그대로(타일 그림은 고른 그림 층, 색은 고른 색)')]
    tbl = '<table class="tbl"><tr><th>지금 오늘 탭 근육 지도에 있던 것</th><th>#141 뒤 어디서 보나</th></tr>' + ''.join(f'<tr><td>{a}</td><td>{b}</td></tr>' for a, b in moves) + '</table>'
    css = BASE_CSS % (W, H) + CARD_CSS + 'h1{font-size:24px;font-weight:700}.lead{font-size:14px;color:#5A5F6B;margin:4px 0 16px}.wrap{padding:24px 28px}'
    html = (f'<div class="wrap"><h1>#141 근육 지도 하나로 — 오늘 탭 카드</h1><div class="lead">같은 데이터(광배·이두 방금, 가슴 회복 중). '
            f'합친 카드는 설계자 추천 그림·색({pic} + {PALETTES[pal][0]})으로 그렸다 — 카드 모양은 그림·색 선택과 따로 간다.</div>'
            f'<div class="cols">{body}</div>{tbl}</div>')
    return css, html, (W, H)



def shoot(css, body, size, out, scale=1.5):
    html = f'<!DOCTYPE html><html><head><meta charset="utf-8"><style>{css}</style></head><body>{body}</body></html>'
    with tempfile.NamedTemporaryFile('w', suffix='.html', delete=False, encoding='utf-8') as f:
        f.write(html)
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', f'--force-device-scale-factor={scale}',
                    f'--window-size={size[0]},{size[1]}', f'--screenshot={out}', f'file://{f.name}'], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    os.remove(f.name)
    assert os.path.getsize(out) > 10000, f'{out} looks empty'


def main(flat_dir, out_dir):
    layers = Layers(flat_dir)
    for sheet, name in ((art_sheet, 'compare-musclemap-141.png'), (card_sheet, 'compare-musclemap-141-card.png')):
        css, body, size = sheet(layers)
        shoot(css + layers.style(), body, size, os.path.join(out_dir, name))


if __name__ == '__main__':
    main(*sys.argv[1:3])
