// #149·#150·#152 시안 공용 — src/ui 부품을 HTML로 흉내 낸다. 크기·색은 tokens.css(src/ui/tokens.ts 자동 생성)만 쓴다.
// 그림은 앱 자산(assets/muscle-map·assets/mascot.png)을 레포 상대 경로로 읽는다.
const ROOT = '../../../../'
const MAP = ROOT + 'assets/muscle-map/'
const MAP_ASPECT = 480 / 954

// SF Symbols 흉내(Icon.tsx 이름 그대로)
const ic = {
  close: (s = 17, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path stroke="${c}" stroke-width="2.4" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>`,
  info: (s = 17, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.2" fill="none" stroke="${c}" stroke-width="1.8"/><circle cx="12" cy="7.6" r="1.3" fill="${c}"/><path stroke="${c}" stroke-width="2" stroke-linecap="round" d="M12 11v6"/></svg>`,
  play: (s = 17, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="${c}" d="M7 4.8v14.4c0 .9 1 1.4 1.7.9l11-7.2c.7-.4.7-1.4 0-1.8l-11-7.2C8 3.4 7 3.9 7 4.8z"/></svg>`,
  swap: (s = 17, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 8h15m0 0l-4-4m4 4l-4 4M20 16H5m0 0l4-4m-4 4l4 4"/></svg>`,
  lighter: (s = 17, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.2" fill="none" stroke="${c}" stroke-width="1.8"/><path fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 7v9m0 0l-4-4m4 4l4-4"/></svg>`,
  next: (s = 13, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="none" stroke="${c}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg>`,
  back: (s = 20, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M15 5l-7 7 7 7"/></svg>`,
  down: (s = 14, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="none" stroke="${c}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" d="M5 9l7 7 7-7"/></svg>`,
  timer: (s = 13, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><circle cx="12" cy="13" r="8" fill="none" stroke="${c}" stroke-width="2"/><path stroke="${c}" stroke-width="2" stroke-linecap="round" d="M12 9v4.5l2.5 1.5M9.5 2.5h5"/></svg>`,
  calendar: (s = 13, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="none" stroke="${c}" stroke-width="2"/><path stroke="${c}" stroke-width="2" stroke-linecap="round" d="M3.5 10h17M8 3v4M16 3v4"/></svg>`,
  strength: (s = 13, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="${c}" d="M1 9.5h2.2v5H1zM3.8 6.2h3.6v11.6H3.8zM7.4 10.7h9.2v2.6H7.4zM16.6 6.2h3.6v11.6h-3.6zM20.8 9.5H23v5h-2.2z"/></svg>`,
  house: (s = 13, c = 'currentColor', fill = false) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="${fill ? c : 'none'}" stroke="${c}" stroke-width="2" stroke-linejoin="round" d="M3.5 11L12 4l8.5 7v9a1 1 0 01-1 1h-5v-6h-5v6h-5a1 1 0 01-1-1z"/></svg>`,
  figure: (s = 13, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><circle cx="12" cy="4.5" r="2.3" fill="${c}"/><path fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M5 9.5l7 1.5 7-1.5M12 11v4.5M12 15.5l-3.5 6M12 15.5l3.5 6"/></svg>`,
  fork: (s = 24, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="none" stroke="${c}" stroke-width="1.9" stroke-linecap="round" d="M7 3v7m-2.5-7v5.5a2.5 2.5 0 005 0V3M7 10.5V21M16.5 21V3c-2 1.5-3 4-3 7.5h3"/></svg>`,
  chart: (s = 24, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="none" stroke="${c}" stroke-width="1.9" stroke-linejoin="round" d="M4 20V13h4v7zM10 20V6h4v14zM16 20V10h4v10z"/></svg>`,
  gear: (s = 24, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2" fill="none" stroke="${c}" stroke-width="1.9"/><path fill="none" stroke="${c}" stroke-width="1.9" stroke-linejoin="round" d="M12 2.8l1.6 2.3 2.7-.7.6 2.7 2.6 1-.9 2.6 1.6 2.3-2.3 1.6.3 2.8-2.8.3-1.2 2.5-2.5-1.2-2.5 1.2-1.2-2.5-2.8-.3.3-2.8L3.8 14.3l1.6-2.3-.9-2.6 2.6-1 .6-2.7 2.7.7z"/></svg>`,
  check: (s = 14, c = 'currentColor', w = 2.8) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  add: (s = 20, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path stroke="${c}" stroke-width="2.3" stroke-linecap="round" d="M12 5v14M5 12h14"/></svg>`,
  remove: (s = 20, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path stroke="${c}" stroke-width="2.3" stroke-linecap="round" d="M5 12h14"/></svg>`,
  flame: (s = 20, id = 'fl') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#F2420F"/><stop offset=".55" stop-color="#FF7A1A"/><stop offset="1" stop-color="#FFC233"/></linearGradient></defs><path fill="url(#${id})" d="M12.6 1.8c.4 3-1.2 4.6-2.8 6.3C8 10 6.2 12 6.2 15.1c0 3.8 2.7 6.6 6 6.6s6-2.6 6-6.4c0-2.9-1.5-4.6-2.5-5.6.1 1.6-.5 2.8-1.6 3.3.3-3.9-.7-8.2-1.5-11.2z"/><path fill="#FFE27A" opacity=".95" d="M12.3 13c.2 1.4-.6 2.2-1.2 2.9-.6.7-1 1.3-1 2.2 0 1.4 1 2.4 2.2 2.4s2.2-1 2.2-2.4c0-1.9-1.1-3.4-2.2-5.1z"/></svg>`,
  question: (s = 17, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.2" fill="none" stroke="${c}" stroke-width="1.8"/><path fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" d="M9.3 9.4a2.8 2.8 0 015.4 1c0 1.9-2.7 2.2-2.7 4"/><circle cx="12" cy="17.6" r="1.2" fill="${c}"/></svg>`,
}

// ─── 부품 ────────────────────────────────────────────
const badge = (label, cls = '', icon) => `<span class="badge ${cls}">${icon ? icon : ''}${label}</span>`
const button = (title, cls = '', icon) => `<div class="btn ${cls}">${icon ?? ''}<span>${title}</span></div>`
const section = (inner, { title, cls = '', trailing = '' } = {}) => `<div class="section">${title ? `<div class="stitle"><span class="f1">${title}</span>${trailing}</div>` : ''}<div class="card ${cls}">${inner}</div></div>`
const panel = (inner, style = '') => `<div class="panel" style="${style}">${inner}</div>`
const listRow = ({ title, overline, description, chips, value, chevron, leading, divider = true, radio, selected, titleCls = '' }) => `<div class="lr ${divider ? 'div' : ''}" style="${selected ? 'background:var(--accent-soft)' : ''}">
  ${leading ?? ''}<div class="lt">${overline ? `<span class="caption sec">${overline}</span>` : ''}<span class="tx ${titleCls} ${selected ? 'acc strong' : ''}">${title}</span>${description ? `<span class="footnote sec" style="white-space:pre-line">${description}</span>` : ''}${chips ? `<div class="chips" style="margin-top:2px">${chips}</div>` : ''}</div>
  ${value !== undefined ? `<span class="val">${value}</span>` : ''}${chevron ? `<span class="sec" style="display:flex">${ic.next(13, 'var(--textDisabled)')}</span>` : ''}
  ${radio ? `<span style="width:20px;height:20px;border-radius:99px;flex:none;display:flex;align-items:center;justify-content:center;${selected ? 'background:var(--accent-fill)' : 'border:1.5px solid var(--borderEmphasized)'}">${selected ? ic.check(12, '#fff', 3.2) : ''}</span>` : ''}
</div>`
const mascot = (size = 64) => `<img src="${ROOT}assets/mascot.png" style="width:${size}px;height:${size}px;flex:none">`

// 부위 그림 — PartIcon.tsx CROP 값 그대로. 부위 층 = recovery[2](목표 근육 빨강, 22.7)
const CROP = {
  chest: ['front', ['chest', 'upperChest'], 0.23], back: ['back', ['lats', 'upperBack', 'lowerBack'], 0.3],
  shoulders: ['front', ['frontShoulders', 'shoulders'], 0.21], arms: ['front', ['biceps', 'triceps', 'forearms'], 0.36],
  core: ['front', ['core'], 0.38], legs: ['front', ['quads', 'adductors', 'calves'], 0.67],
}
const ly = (file, color, l, t, w, h) => `<div class="ly" style="left:${l}px;top:${t}px;width:${w}px;height:${h}px;-webkit-mask-image:url(${MAP}${file}.png);background:${color}"></div>`
function partIcon(part, size = 40) {
  const [side, regions, center] = CROP[part]
  const w = size * 1.3, h = w / MAP_ASPECT, l = (size - w) / 2, t = size / 2 - center * h
  return `<div class="pi" style="width:${size}px;height:${size}px">${ly(side + '-body', 'var(--muscleBase)', l, t, w, h)}${regions.map((r) => ly(`${side}-${r}`, 'var(--recovery-2)', l, t, w, h)).join('')}</div>`
}
// 몸 앞·뒤 전체(새 자르기 'whole' — 근육 지도 층 그대로, 새 그림 아님). regions: { front: [...], back: [...] }
function bodyPair(regions, h = 64, bg = 'var(--bgSurface)', pad = 6) {
  const bh = h - pad * 2, bw = bh * MAP_ASPECT
  const one = (side) => `<div style="position:relative;width:${bw}px;height:${bh}px">${ly(side + '-body', 'var(--muscleBase)', 0, 0, bw, bh)}${(regions[side] ?? []).map((r) => ly(`${side}-${r}`, 'var(--recovery-2)', 0, 0, bw, bh)).join('')}</div>`
  return `<div class="pi" style="height:${h}px;padding:${pad}px ${pad + 2}px;display:flex;gap:3px;background:${bg}">${one('front')}${one('back')}</div>`
}

// ─── 플랜 자료(src/core/plans.ts PLAN_TEMPLATES 이름·Day·why 그대로) ───
// 부위 층: 각 Day 슬롯의 muscle → 지도 영역(bodyRegions.ts와 같은 묶음, 대략)
const R = {
  chest: { front: ['chest', 'upperChest'] }, back: { back: ['lats', 'upperBack', 'lowerBack'] }, shoulders: { front: ['frontShoulders', 'shoulders'], back: ['rearShoulders'] },
  arms: { front: ['biceps', 'forearms'], back: ['triceps'] }, quads: { front: ['quads', 'adductors'] }, hams: { back: ['hamstrings', 'hips'] }, calves: { front: ['calves'], back: ['calves'] }, core: { front: ['core'] },
}
const merge = (...keys) => keys.reduce((acc, k) => { for (const [s, list] of Object.entries(R[k])) acc[s] = [...new Set([...(acc[s] ?? []), ...list])]; return acc }, {})
const ALL = merge('chest', 'back', 'shoulders', 'arms', 'quads', 'hams', 'core')
const PLANS = [
  { id: 'fullbody-ab', name: '전신 A/B', place: 'gym', why: '매번 전신을 해요. 같은 동작을 자주 반복해서 자세를 빨리 익혀요.', short: '매번 전신, 자세를 빨리 익혀요',
    days: [['전신 A', '하체 앞 · 밀기 중심', merge('quads', 'chest', 'back', 'shoulders', 'hams', 'core')], ['전신 B', '엉덩이 · 당기기 중심', merge('hams', 'chest', 'back', 'shoulders', 'quads', 'arms')]], min: [40, 45] },
  { id: 'upper-lower', name: '상체·하체 분할', place: 'gym', why: '상체와 하체를 번갈아 해서 부위마다 주 2번 자극이 가요.', short: '상체·하체 번갈아, 부위마다 주 2번',
    days: [['상체 A', '가슴 · 등 · 어깨 · 팔', merge('chest', 'back', 'shoulders', 'arms')], ['하체 A', '스쿼트 중심', merge('quads', 'hams', 'calves', 'core')], ['상체 B', '윗가슴 · 등 넓이', merge('chest', 'back', 'shoulders', 'arms')], ['하체 B', '엉덩이 · 햄스트링 중심', merge('quads', 'hams', 'calves', 'core')]], min: [35, 40] },
  { id: 'ppl', name: '밀기·당기기·하체', place: 'gym', why: '밀기·당기기·하체로 나눠 한 번에 한 부위군을 충분히 해요.', short: '밀기 · 당기기 · 하체를 하루씩',
    days: [['밀기', '가슴 · 어깨 · 삼두', merge('chest', 'shoulders')], ['당기기', '등 · 후면어깨 · 이두', { back: ['lats', 'upperBack', 'lowerBack', 'rearShoulders'], front: ['biceps', 'forearms'] }], ['하체', '앞 · 뒤 · 엉덩이', merge('quads', 'hams', 'calves', 'core')]], min: [30, 35] },
  { id: 'strength-5x5', name: '5×5 스트렝스', place: 'gym', why: '큰 바벨 동작 3개를 무겁게, 적은 횟수로 해요. 매번 조금씩 무게를 올리는 게 핵심이에요.', short: '큰 바벨 3개를 무겁게, 조금씩 올려요',
    days: [['스트렝스 A', '스쿼트 · 벤치 · 로우', merge('quads', 'chest', 'back', 'core')], ['스트렝스 B', '스쿼트 · 프레스 · 데드리프트', merge('quads', 'shoulders', 'hams', 'core')]], min: [30, 40] },
  { id: 'dumbbell-fullbody', name: '덤벨 전신', place: 'dumbbell', why: '덤벨 한 쌍으로 전신을 고르게 해요.', short: '덤벨 한 쌍으로 전신',
    days: [['덤벨 전신 A', '스쿼트 · 프레스 · 로우', merge('quads', 'chest', 'back', 'shoulders', 'arms', 'core')], ['덤벨 전신 B', '힙힌지 · 런지 · 어깨', merge('hams', 'quads', 'back', 'shoulders', 'arms', 'core')]], min: [30, 35] },
  { id: 'dumbbell-upper-lower', name: '덤벨 상·하체', place: 'dumbbell', why: '덤벨로 상체와 하체를 번갈아 해요.', short: '덤벨로 상체·하체 번갈아',
    days: [['덤벨 상체', '가슴 · 등 · 어깨 · 팔', merge('chest', 'back', 'shoulders', 'arms')], ['덤벨 하체', '앞 · 뒤 · 엉덩이', merge('quads', 'hams', 'core')]], min: [35, 40] },
  { id: 'bodyweight', name: '맨몸 전신', place: 'bodyweight', why: '기구 없이 큰 근육부터 고르게 해요.', short: '기구 없이 큰 근육부터',
    days: [['맨몸 A', '스쿼트 · 푸시업 · 로우', merge('quads', 'chest', 'back', 'hams', 'core')], ['맨몸 B', '런지 · 어깨 · 삼두', merge('quads', 'shoulders', 'back', 'arms', 'core')]], min: [25, 25] },
  { id: 'bodyweight-abc', name: '맨몸 전신 A/B/C', place: 'bodyweight', why: '기구 없이 큰 근육부터, 세 가지 날을 돌려 가며 해요.', short: '기구 없이, 세 가지 날을 돌려요',
    days: [['맨몸 A', '스쿼트 · 푸시업 · 로우', merge('quads', 'chest', 'back', 'hams', 'core')], ['맨몸 B', '런지 · 어깨 · 삼두', merge('quads', 'shoulders', 'back', 'arms', 'core')], ['맨몸 C', '하체 · 가슴 · 코어', merge('quads', 'hams', 'chest', 'core')]], min: [25, 25] },
]
const PLACE = { gym: ['헬스장', ic.strength], dumbbell: ['덤벨이 있는 집', ic.house], bodyweight: ['맨몸', ic.figure] }
const PLACE_SHORT = { gym: '헬스장', dumbbell: '집 · 덤벨', bodyweight: '맨몸' }

// ─── 폰 틀 ───────────────────────────────────────────
function phone({ scheme = 'light', h = 932, body = '', tab, nav, overlay = '', fold, extraCls = '' }) {
  const ink = scheme === 'dark' ? '#fff' : '#000'
  const status = `<div class="island"></div><div class="status"><span>9:41</span><span class="sicons"><svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="${ink}"/><rect x="5" y="6" width="3" height="6" rx="1" fill="${ink}"/><rect x="10" y="3" width="3" height="9" rx="1" fill="${ink}"/><rect x="15" y="0" width="3" height="12" rx="1" fill="${ink}"/></svg><svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="${ink}" opacity=".4"/><rect x="2" y="2" width="18" height="9" rx="2" fill="${ink}"/><rect x="24.5" y="4" width="1.8" height="5" rx="1" fill="${ink}" opacity=".4"/></svg></span></div>`
  const tabs = tab ? `<div class="tabbar">${[['오늘', (c) => ic.house(24, c, tab === '오늘')], ['식단', (c) => ic.fork(24, c)], ['기록', (c) => ic.calendar(24, c)], ['분석', (c) => ic.chart(24, c)], ['설정', (c) => ic.gear(24, c)]]
    .map(([n, f]) => `<div class="tab ${tab === n ? 'on' : ''}">${f(tab === n ? 'var(--textAccent)' : 'var(--textSecondary)')}<span>${n}</span></div>`).join('')}</div>` : ''
  const navbar = nav ? `<div class="navbar"><span class="back">${ic.back(20, 'var(--textPrimary)')}</span>${nav}</div>` : ''
  const foldLine = fold ? `<div class="fold" style="top:${fold}px"><span>첫 화면 끝 (932)</span></div>` : ''
  return `<div class="phone ${scheme} ${extraCls}" style="${h === 'auto' ? 'min-height:932px' : `height:${h}px`}">${status}${navbar}${body}${tabs}${overlay}${foldLine}<div class="home"></div></div>`
}

// 오늘 탭(index.tsx Home 위쪽) — 시트 뒤 배경과 #152 오늘 화면
function todayTop({ day = 'Day 1 — Push', parts = ['가슴', '어깨', '팔'], summary = '6가지 운동 · 18세트 · 약 50분', deload = false, routine = 'PPL 3분할' } = {}) {
  return `<div class="scr" style="padding-top:8px">
    <div class="col" style="gap:2px"><div class="row g2"><span class="largeTitle f1">오늘</span>${badge(`<span><span class="rd num" style="font-weight:700">3</span>주 연속</span>`, '', ic.flame(20)).replace('class="badge ', 'class="badge streakb ')}</div><span class="subhead sec">12월 15일 화요일</span></div>
    ${section(`<div style="position:absolute;width:180px;height:180px;right:-30px;top:-40px;border-radius:999px;background:var(--heroDecor)"></div>${panel(`
      <div class="row g2"><span class="subhead f1">오늘 할 운동</span>${button(routine + ` ${ic.next(11)}`, 'small hero2')}</div>
      <span class="largeTitle k">${day}</span>
      ${deload ? `<div class="chips">${badge('가볍게 하는 날', 'onhero')}</div>` : `<div class="chips">${parts.map((p) => badge(p, 'onhero')).join('')}</div>`}
      <span class="subhead">${summary}</span>
      ${deload ? `<div class="row g1h"><span class="subhead f1">평소 무게로 세트를 절반만 해요</span>${ic.info(17, '#fff')}</div>` : ''}
      ${button(deload ? '가벼운 운동 시작' : '운동 시작', 'large hero1', ic.play(17, 'var(--accent-fill)'))}
      <div class="row g2"><div class="f1">${button('다른 Day', 'hero2', ic.swap(17, '#fff'))}</div><div class="f1">${deload ? button('평소대로 하기', 'hero2', ic.lighter(17, '#fff')) : button('가볍게 하기', 'hero2', ic.lighter(17, '#fff'))}</div></div>
    `, 'padding:20px')}`, { cls: 'hero' })}
  </div>`
}
const streakCss = `<style>.streakb{background:var(--streak-soft)!important;color:var(--streak-text)!important;min-height:34px!important;font-size:15px!important;font-weight:700!important}</style>`

// render.sh가 페이지 높이를 읽는다(그림이 다 그려진 뒤)
function done() { document.body.setAttribute('data-height', String(Math.ceil(document.documentElement.scrollHeight))) }
