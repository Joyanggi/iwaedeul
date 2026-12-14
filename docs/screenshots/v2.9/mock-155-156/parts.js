// #155·#156 시안 부품 — ../mock-149-150-152/common.js(폰 틀·Badge·Button·ListRow·Section·PartIcon)를 그대로 쓰고,
// 운동 화면·기록 화면에만 있는 것(머리줄 오른쪽 버튼, 세트 칸, 세트 한 줄, 유산소 카드, 빈 상태, 시트, 확인 창)을 더한다.
// 모양은 지금 src/ui 부품 그대로다(새 부품 모양 없음 — 모양 바꾸기는 #162). 값은 tokens.css(= src/ui/tokens.ts)만 쓴다.

// 글꼴: 레포에 들어온 나눔스퀘어라운드(#152 RF1) — 굵기 400 → R, 600 → B, 700·800 → EB(RF2 표)
const FONT = ROOT + 'assets/fonts/'
document.head.insertAdjacentHTML('beforeend', `<style>
@font-face { font-family: 'NSR'; src: url('${FONT}NanumSquareRoundOTFR.otf'); font-weight: 100 499; }
@font-face { font-family: 'NSR'; src: url('${FONT}NanumSquareRoundOTFB.otf'); font-weight: 500 649; }
@font-face { font-family: 'NSR'; src: url('${FONT}NanumSquareRoundOTFEB.otf'); font-weight: 650 1000; }
.phone { --f-text: 'NSR', sans-serif; --f-round: 'NSR', sans-serif; }
.phone .status { font-family: -apple-system; }
.phone .tabbar .tab { font-family: 'NSR'; }
</style>`)

Object.assign(ic, {
  share: (s = 19, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 3v12M7.5 7.5L12 3l4.5 4.5M7 11H5.5v9.5h13V11H17"/></svg>`,
  more: (s = 19, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><circle cx="5.5" cy="12" r="1.9" fill="${c}"/><circle cx="12" cy="12" r="1.9" fill="${c}"/><circle cx="18.5" cy="12" r="1.9" fill="${c}"/></svg>`,
  list: (s = 19, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path stroke="${c}" stroke-width="2.2" stroke-linecap="round" d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.4" fill="${c}"/><circle cx="4.5" cy="12" r="1.4" fill="${c}"/><circle cx="4.5" cy="18" r="1.4" fill="${c}"/></svg>`,
  heart: (s = 13, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="${c}" d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0112 7.6a4.3 4.3 0 017.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>`,
  trash: (s = 17, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/></svg>`,
})

// 지적 표시(빨간 번호) — 폰 안에 글과 나란히 둔다
const pin = (n) => `<span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:13px;background:#E5484D;color:#fff;font:800 15px -apple-system;flex:none;box-shadow:0 0 0 3px rgba(229,72,77,.25)">${n}</span>`
const strike = (inner) => `<div style="position:relative">${inner}<div style="position:absolute;inset:-4px;border:3px dashed #E5484D;border-radius:18px"></div></div>`

// 머리줄(내비게이션 헤더, 시스템) — 왼쪽 둥근 뒤로, 가운데 제목(+ 운동한 시간), 오른쪽 버튼(아이콘 원·글자 캡슐·주 캡슐)
function hnav({ title = '', sub, back = true, right = [] }) {
  const glass = 'background:var(--bgCard);box-shadow:0 1px 6px rgba(0,0,0,.08)'
  const item = (r) => r.icon ? `<span style="width:44px;height:44px;border-radius:22px;display:flex;align-items:center;justify-content:center;${glass}">${r.icon}</span>`
    : `<span style="height:44px;padding:0 16px;border-radius:22px;display:flex;align-items:center;font-weight:600;font-size:17px;${r.prominent ? 'background:var(--accent-fill);color:#fff' : glass}">${r.label}</span>`
  return `<div style="height:56px;display:flex;align-items:center;gap:8px;padding:0 16px;position:relative">
    ${back ? `<span style="width:44px;height:44px;border-radius:22px;display:flex;align-items:center;justify-content:center;${glass}">${ic.back(20, 'var(--textPrimary)')}</span>` : '<span style="width:44px"></span>'}
    <div style="position:absolute;left:0;right:0;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none">
      <span style="font-weight:600;font-size:17px">${title}</span>${sub ? `<span class="caption sec num row g1">${ic.timer(12, 'var(--textSecondary)')}${sub}</span>` : ''}</div>
    <span class="f1"></span>${right.map(item).join('')}</div>`
}

// 세트 숫자 칸(NumberField setField): 높이 64·반경 18·fillNeutral, 양 끝 −/+, 숫자 title1 둥근
const numField = (value, unit, faint) => `<div style="flex:1;min-width:0;height:64px;border-radius:18px;background:var(--fillNeutral);display:flex;align-items:center">
  <span style="width:44px;display:flex;justify-content:center">${ic.remove(20, 'var(--textPrimary)')}</span>
  <span class="f1" style="text-align:center"><span class="title1 rd num" style="${faint ? 'color:var(--textSecondary);font-weight:400' : ''}">${value}</span><span class="footnote sec"> ${unit}</span></span>
  <span style="width:44px;display:flex;justify-content:center">${ic.add(20, 'var(--textPrimary)')}</span></div>`
// 끝낸 표시 원(ProgressRing done) — 26 초록 면 + 흰 ✓ / 빈 고리
const doneMark = (done = true) => done ? `<span style="width:26px;height:26px;border-radius:13px;background:var(--success-fill);display:flex;align-items:center;justify-content:center;flex:none">${ic.check(15, '#fff', 3.2)}</span>`
  : `<span style="width:26px;height:26px;border-radius:13px;border:3px solid var(--borderEmphasized);flex:none"></span>`

// SetInputs mode 'edit' — 테두리 칸 + 이름 줄(라벨·✓) + 무게·횟수 두 칸
const setEdit = (s, i, extra = '') => `<div style="display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:var(--r-tile);border:1.5px solid var(--border)">
  <div class="row g2" style="min-height:26px"><span class="footnote strong sec f1">세트 ${i + 1}</span>${extra}${doneMark(s[2])}</div>
  <div class="row g2">${numField(s[0], 'kg')}${numField(s[1], '회')}</div></div>`
// SetInputs mode 'row'(끝낸 세트 한 줄) — 보기 모드는 같은 줄에서 ✓를 누를 수 없게만(view)
const setRow = (s, i, { last = false, tappable = false } = {}) => `<div style="padding:0 12px;${last ? '' : 'border-bottom:1px solid var(--border)'}">
  <div class="row g3" style="min-height:44px;padding:4px 0">
    <span class="subhead strong sec num" style="min-width:16px">${i + 1}</span>
    <span class="f1 num"><span class="title3 rd strong">${fw(s[0])}</span><span class="footnote sec"> kg</span><span class="title3">  ×  </span><span class="title3 rd strong">${s[1]}</span><span class="footnote sec"> 회</span></span>
    ${tappable ? doneMark(s[2]) : `<span style="display:flex;opacity:${s[2] ? 1 : 0}">${ic.check(17, 'var(--success-fill)', 3)}</span>`}</div></div>`
const fw = (n) => Number.isInteger(n) ? String(n) : n.toFixed(1)

// 줄 안 작은 버튼 묶음(ButtonRow small secondary)
const smallBtns = (items) => `<div class="row g2" style="flex-wrap:wrap">${items.map(([t, dis]) => `<div class="btn small secondary" style="${dis ? 'opacity:.45' : ''}">${t === '세트 추가' ? ic.add(15) : ''}<span>${t}</span></div>`).join('')}</div>`
// 접기 머리(Collapsible) — 제목 + (동작) + ▾
const collHead = (title, action = '', open = false) => `<div class="coll"><span class="ct">${title}</span>${action}<span class="cc" style="transform:rotate(${open ? 180 : 0}deg)">${ic.down(14, 'var(--textSecondary)')}</span></div>`
// 진행 막대(ProgressBar): 칸 = 종목, 높이 8, 틈 4
const progress = (fills) => `<div class="row" style="gap:4px">${fills.map((f) => `<div class="f1" style="height:8px;border-radius:99px;background:var(--bgSurface);overflow:hidden"><div style="width:${f * 100}%;height:100%;background:var(--accent-fill)"></div></div>`).join('')}</div>`
// 시스템 Segmented
const segmented = (values, sel) => `<div class="row" style="background:var(--fillNeutral);border-radius:10px;padding:2px;height:34px">${values.map((v, i) => `<div class="f1" style="height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:${i === sel ? 600 : 500};${i === sel ? 'background:var(--bgCard);box-shadow:0 1px 4px rgba(0,0,0,.12)' : ''}">${v}</div>`).join('')}</div>`
// 빈 상태(EmptyState): 마스코트 + 굵은 한 줄 + 설명 + 행동 하나
const emptyState = (title, desc, action) => `<div class="col" style="align-items:center;gap:8px;padding:12px 0">${mascot(64)}<span class="tx strong" style="text-align:center">${title}</span><span class="footnote sec" style="text-align:center">${desc}</span>${action ? `<div style="align-self:stretch;margin-top:4px">${action}</div>` : ''}</div>`
// LabeledField(강도·메모)
const labeled = (label, value, placeholder) => `<div class="col g1"><span class="footnote sec">${label}</span><div style="min-height:48px;border-radius:var(--r-control);background:var(--fillNeutral);display:flex;align-items:center;padding:0 14px" class="${value ? '' : 'sec'}">${value || placeholder}</div></div>`
// 유산소 숫자 칸(NumberField 보통 — 시간·거리)
const smallNum = (label, value, blank) => `<div class="f1 col g1" style="min-width:104px"><span class="footnote sec">${label}</span>${numField(blank ? '–' : value, label.includes('분') ? '분' : 'km', blank)}</div>`

// iOS 확인 창(Alert, 시스템) — iOS 26 모양 대략
function alertBox(title, message, buttons) {
  return `<div class="scrim"></div><div style="position:absolute;left:50%;top:50%;width:300px;margin-left:-150px;transform:translateY(-50%);z-index:12;background:var(--bgCard);border-radius:34px;padding:22px 18px 16px;box-shadow:0 20px 60px rgba(0,0,0,.3);font-family:-apple-system,'Apple SD Gothic Neo'">
    <div style="text-align:center;font-weight:700;font-size:17px">${title}</div>
    ${message ? `<div style="text-align:center;font-size:14px;margin-top:6px;line-height:1.4;color:var(--textSecondary)">${message}</div>` : ''}
    <div class="col g2" style="margin-top:16px">${buttons.map(([t, kind]) => `<div style="height:48px;border-radius:24px;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:${kind === 'bold' ? 700 : 500};background:${kind === 'bold' ? 'var(--accent-fill)' : 'var(--fillNeutral)'};color:${kind === 'bold' ? '#fff' : kind === 'red' ? 'var(--danger-text)' : 'var(--textPrimary)'}">${t}</div>`).join('')}</div></div>`
}

// 시트(PageSheet, 화면 거의 전체) — 뒤 화면은 줄어든다
function pageSheet({ title, body, footer = '', behind = '' }) {
  return `<div class="behind shrunk" style="background:var(--bgBody)"><div style="height:59px"></div>${behind}</div>
  <div class="scrim" style="background:rgba(0,0,0,.18)"></div><div class="sheet page" style="display:flex;flex-direction:column">
  <div class="sheethead"><span class="ibtn">${ic.close(17, 'var(--textPrimary)')}</span><span class="title3 f1">${title}</span></div><div class="divider"></div>
  <div style="padding:16px 20px;display:flex;flex-direction:column;gap:16px;flex:1;overflow:hidden">${body}</div>
  ${footer ? `<div style="padding:8px 20px 34px">${footer}</div>` : ''}</div>`
}

// 시안 종이 — 안 이름표
const opt = (tag, title, note, phones, { star = false, w } = {}) => `<div class="grp"><div class="tag"><b class="${tag === '지금' ? 'now' : ''}">${tag}</b><span>${title}${star ? ' <span class="star">★ 추천</span>' : ''}</span></div>
  <div class="note" style="max-width:${w ?? Math.max(280, phones.length * 290)}px">${note}</div><div class="phones">${phones.join('')}</div></div>`
const capd = (cap, inner) => `<div><div class="cap">${cap}</div>${inner}</div>`
// 폰 안 일부만 오린 조각(같은 430 폭, 바탕 bgBody) — 비교할 자리만 보일 때
const crop = (scheme, inner, h) => `<div class="phone ${scheme}" style="border-radius:28px;${h ? `height:${h}px` : ''}"><div class="scr" style="padding-top:20px">${inner}</div></div>`
const pageCss = `<style>
  .grp { display: flex; flex-direction: column; gap: 8px; }
  .grp .phones { display: flex; gap: 22px; zoom: .62; align-items: flex-start; }
  .cap { font: 700 15px -apple-system; color: #3F4450; padding-left: 6px; zoom: 1.6; margin-bottom: 4px; }
  .arrow { align-self: center; font: 800 64px -apple-system; color: #8A8E97; }
  .opts { flex-wrap: wrap; row-gap: 28px; }
</style>`
