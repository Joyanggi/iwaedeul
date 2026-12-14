// #150 플랜 찾기 화면 조각 — 지금(src/app/plans.tsx·PlanFaq.tsx 그대로)과 A·B·C 안
const FAQ_NOW = [
  ['못 지킨 날이 있어도 돼요', '그럼요. 오늘 탭은 요일이 아니라 마지막으로 한 운동 다음 순서를 골라 줘요. 오래 쉬었다 오면 첫 운동을 가볍게 하자고 권해요.'],
  ['플랜과 루틴은 뭐가 달라요', '플랜은 질문에 맞춰 짜 둔 시작 구성이에요. 시작하면 내 루틴이 되고, 그 뒤에는 루틴 화면에서 종목과 세트를 마음대로 고칠 수 있어요.'],
  ['무게는 어떻게 정해요', '첫 무게는 비워 두고 시작해요. 가볍게 해 보며 맞추면 다음부터 지난 기록 무게를 채워 주고, 목표 횟수를 다 채우면 오늘 탭이 올릴 무게를 제안해요.'],
]
// 줄인 말(질문은 그대로 — app-scans가 잠근 글)
const FAQ_SHORT = [
  ['못 지킨 날이 있어도 돼요', '그럼요. 요일이 아니라 지난번 다음 순서로 골라 줘요. 오래 쉬었으면 가볍게 시작하자고 해요.'],
  ['플랜과 루틴은 뭐가 달라요', '플랜은 시작용 구성이에요. 시작하면 내 루틴이 되고, 루틴 화면에서 마음대로 고쳐요.'],
  ['무게는 어떻게 정해요', '첫 무게는 비워 두고 가볍게 맞춰요. 다음부터 지난 무게를 채우고, 다 채우면 올릴 무게를 알려 줘요.'],
]
const INTRO_NOW = '설문 없이 바로 고를 수 있어요. 목표와 경험은 다음 화면에서 바꿔요.'
const INTRO_SHORT = '골라 보고, 목표는 다음 화면에서 바꿔요.'
const nav = '플랜 찾기'
const GAP_TOP = ''
const ico = (svg, cls = 'sec') => `<span style="display:inline-flex">${svg}</span>`
const chip = (svg, label) => badge(label, '', svg)
const chipsFor = (p, { place = true } = {}) => `${place ? chip(PLACE[p.place][1](13, 'var(--textSecondary)'), PLACE_SHORT[p.place]) : ''}${chip(ic.calendar(13, 'var(--textSecondary)'), `${p.days.length}가지 날`)}${chip(ic.timer(13, 'var(--textSecondary)'), `약 ${p.min[0]}분`)}`

// ─── 목록 ────────────────────────────────────────────
// 지금: 한 카드 안 ListRow — 이름, "장소 · Day / Day\n설명", 칩 "약 N분"(plans.tsx:91)
const listNow = () => `${GAP_TOP}<div class="scr" style="padding-top:4px">
  <span class="tx sec">${INTRO_NOW}</span>
  ${section(PLANS.map((p, i) => listRow({ title: p.name, description: `${PLACE[p.place][0]} · ${p.days.map((d) => d[0]).join(' / ')}\n${p.why}`, chips: badge(`약 ${p.min[0]}분`), chevron: true, divider: i < PLANS.length - 1 })).join(''), { title: '기본 플랜' })}
  ${faqNowSection()}
  ${button('질문에 답하고 찾기', 'secondary onbody')}
</div>`

// A: 한 카드 그대로, 앞에 장소 아이콘 칸 · 설명 한 줄 · 아이콘 칩(Day 수·분). 장소는 아이콘 칸이 말한다
const placeTile = (p) => `<div class="pi" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center">${PLACE[p.place][1](22, 'var(--textSecondary)')}</div>`
const listA = () => `${GAP_TOP}<div class="scr" style="padding-top:4px">
  <span class="tx sec">${INTRO_SHORT}</span>
  ${section(PLANS.map((p, i) => listRow({ leading: placeTile(p), title: p.name, titleCls: 'strong', description: p.short, chips: chipsFor(p, { place: false }), chevron: true, divider: i < PLANS.length - 1 })).join(''), { title: '기본 플랜' })}
  ${faqRowsSection()}
  ${button('질문에 답하고 찾기', 'secondary onbody')}
</div>`

// B: 플랜마다 카드 — 이름 + 한 줄 + Day 그림 띠(근육 지도 층, 목표 근육 빨강) + 아이콘 칩. 맨 위 마스코트 말풍선이 질문 길을 연다
const dayStrip = (p, h = 70) => `<div class="row" style="gap:8px;align-items:flex-start">${p.days.map(([n, , regions]) => `<div class="col" style="align-items:center;gap:4px">${bodyPair(regions, h)}<span class="caption sec">${n}</span></div>`).join('')}</div>`
const planCard = (p) => section(panel(`<div class="row g2"><div class="col f1" style="gap:2px"><span class="title3">${p.name}</span><span class="subhead sec">${p.short}</span></div>${ic.next(14, 'var(--textDisabled)')}</div>
  ${dayStrip(p)}<div class="chips">${chipsFor(p)}</div>`, 'gap:12px'))
const askBubble = () => `<div class="row" style="align-items:flex-start;gap:8px">${mascot(64)}<div class="bubble"><span class="tx strong">뭘 고를지 모르겠으면</span><span class="subhead sec">질문 6개에 답하면 맞는 플랜을 골라 줘요.</span><div style="margin-top:6px">${button('질문에 답하기', 'small secondary')}</div></div></div>`
const listB = () => `${GAP_TOP}<div class="scr" style="padding-top:4px;gap:var(--sp-gap)">
  ${askBubble()}
  <div class="stitle title3" style="padding:12px 4px 0">기본 플랜</div>
  ${PLANS.map(planCard).join('')}
  <div style="height:12px"></div>${faqCollapseSection()}
</div>`

// C: 장소를 먼저 고른다(Segmented) — 그 장소 플랜만 B 카드로
const seg = (values, on) => `<div style="display:flex;background:var(--fillNeutral);border-radius:9px;padding:2px;min-height:36px">${values.map((v, i) => `<div style="flex:1;display:flex;align-items:center;justify-content:center;border-radius:7px;font:${i === on ? 600 : 500} 13px -apple-system,'Apple SD Gothic Neo';${i === on ? 'background:var(--bgCard);box-shadow:0 1px 4px rgba(0,0,0,.12)' : ''}">${v}</div>`).join('')}</div>`
const listC = () => `${GAP_TOP}<div class="scr" style="padding-top:4px;gap:var(--sp-gap)">
  ${askBubble()}
  <div style="height:4px"></div>${seg(['헬스장 4', '집 · 덤벨 2', '맨몸 2'], 0)}
  ${PLANS.filter((p) => p.place === 'gym').map((p) => section(panel(`<div class="row g2"><div class="col f1" style="gap:2px"><span class="title3">${p.name}</span><span class="subhead sec">${p.short}</span></div>${ic.next(14, 'var(--textDisabled)')}</div>
    ${dayStrip(p)}<div class="chips">${chipsFor(p, { place: false })}</div>`, 'gap:12px'))).join('')}
  <div style="height:12px"></div>${faqRowsSection()}
</div>`

// ─── 자주 묻는 질문 ──────────────────────────────────
function faqNowSection() {
  return section(panel(FAQ_NOW.map(([q, a]) => `<div class="col g1"><span class="tx strong">${q}</span><span class="tx sec">${a}</span></div>`).join('')), { title: '자주 묻는 질문' })
}
// A: 질문 줄 → ⓘ와 같은 짧은 시트(HelpSheet)로 답
function faqRowsSection() {
  return section(FAQ_SHORT.map(([q], i) => listRow({ leading: `<span style="display:flex">${ic.question(20, 'var(--textSecondary)')}</span>`, title: q, chevron: true, divider: i < 2 })).join(''), { title: '자주 묻는 질문' })
}
// B: 접기(Collapsible) — 첫 줄을 연 모습
function faqCollapseSection(open = 0) {
  return section(FAQ_SHORT.map(([q, a], i) => `<div style="position:relative">${`<div class="coll"><span class="ct">${q}</span><span class="cc" style="${i === open ? 'transform:rotate(180deg)' : ''}">${ic.down(14, 'var(--textSecondary)')}</span></div>`}${i === open ? `<div style="padding:0 16px 14px"><span class="tx sec">${a}</span></div>` : ''}${i < 2 ? '<div class="divider" style="margin-left:16px"></div>' : ''}</div>`).join(''), { title: '자주 묻는 질문' })
}
// 질문 시트(HelpSheet 모양: 제목, 문장, 닫기)
const faqSheet = ([q, a]) => `<div class="scrim"></div><div class="sheet compact">
  <div class="sheethead"><span class="ibtn flat">${ic.close(17, 'var(--textPrimary)')}</span><span class="title3 f1">${q}</span></div>
  <div style="padding:0 20px 16px"><span class="tx">${a}</span></div><div style="padding:0 20px 8px">${button('닫기', 'large secondary')}</div></div>`

// ─── 결과(플랜 상세) ─────────────────────────────────
const PLAN = {
  title: '주 3회 전신 A/B · 근비대', summary: '처음이에요 — 전신 A, 전신 B를 돌려 가며 해요.', short: '전신 A·B를 돌려 가며 해요',
  reasons: ['주 3회 · 매번 전신을 해요. 같은 동작을 자주 반복해서 자세를 빨리 익혀요.', '근비대가 목표라 큰 동작은 8~12회, 2~3회 더 할 수 있을 만큼 남기고 끝내요.', '처음이라 종목당 2세트로 시작해요. 무게보다 자세가 먼저예요.'],
  reasonsShort: [[ic.calendar, '주 3회, 매번 전신 — 자세를 빨리 익혀요'], [ic.timer, '큰 동작 8~12회, 2~3회 남기고 끝내요'], [ic.strength, '처음이라 종목마다 2세트, 자세 먼저']],
  days: [
    { name: '전신 A', sub: '허벅지 앞 · 가슴 · 등 · 어깨 · 허벅지 뒤 · 코어', min: 30, regions: PLANS[0].days[0][2], lines: [['레그프레스', 2, '8~12', 120, '무릎이 불편하면 내려가는 깊이를 줄여서'], ['체스트프레스 머신 (플랫)', 2, '8~12', 120, ''], ['랫풀다운 (일반 그립)', 2, '8~12', 120, ''], ['숄더프레스 머신', 2, '8~12', 120, ''], ['시티드/라잉 레그 컬', 2, '10~15', 90, ''], ['머신/케이블 크런치', 2, '12~20', 60, '']] },
    { name: '전신 B', sub: '엉덩이 · 가슴 · 등 · 허벅지 뒤 · 어깨 · 허벅지 앞 · 팔', min: 38, regions: PLANS[0].days[1][2], lines: [['바벨 힙 쓰러스트', 2, '8~12', 120, ''], ['덤벨 인클라인 프레스', 2, '8~12', 120, ''], ['시티드 케이블 로우', 2, '8~12', 120, ''], ['루마니안 데드리프트', 2, '8~12', 120, '등을 곧게, 햄스트링이 당기는 데까지만'], ['덤벨/케이블 레터럴 레이즈', 2, '10~15', 90, ''], ['레그 익스텐션', 2, '10~15', 90, ''], ['케이블/덤벨 컬', 2, '10~15', 90, ''], ['케이블 푸쉬다운', 2, '10~15', 90, '']] },
  ],
}
const cells = (onHero = false) => `<div class="row g2">${[[ic.calendar, '운동 빈도', '주 3회'], [ic.timer, '한 번에', '약 40분'], [ic.strength, '경험', '처음']].map(([f, l, v]) =>
  `<div class="col f1 g1" style="padding:12px;border-radius:6px;background:${onHero ? 'var(--onAccentSoft)' : 'var(--bgBody)'}"><div class="row g1">${f(13, onHero ? '#fff' : 'var(--textSecondary)')}<span class="footnote ${onHero ? '' : 'sec'}">${l}</span></div><span class="tx strong num">${v}</span></div>`).join('')}</div>`
const segRow = (label, values, on) => `<div class="col g1">${seg(values, on)}</div>`
const goalPanel = () => panel(`${segRow('목표', ['근비대', '근력', '감량', '체력'], 0)}${segRow('경험', ['처음', '해 봤어요', '1년 이상'], 0)}${segRow('주 횟수', ['2회', '3회', '4회', '5회', '6회'], 1)}`)

const resultNow = () => `${GAP_TOP}<div class="scr" style="padding-top:4px">
  ${section(panel(`<span class="title2">${PLAN.title}</span><span class="tx sec">${PLAN.summary}</span>${cells()}`))}
  ${section(goalPanel(), { title: '목표와 빈도 바꾸기' })}
  ${section(panel(PLAN.reasons.map((r) => `<span class="tx">· ${r}</span>`).join('')), { title: '이렇게 구성했어요' })}
  ${PLAN.days.map((d) => section(`<div style="padding:12px 16px 0"><span class="footnote sec">${d.sub}</span></div>${d.lines.map(([n, s, r, rest, note], i) => listRow({ title: n, description: [`휴식 ${rest}초`, note].filter(Boolean).join(' · '), value: `${s}세트 · ${r}회`, divider: i < d.lines.length - 1 })).join('')}`, { title: `${d.name} · 약 ${d.min}분` })).join('')}
  ${faqNowSection()}
  <span class="footnote sec">첫 무게는 비워 두고 시작해요. 목표 횟수를 다 채우면 오늘 탭이 다음 무게를 제안해요. 날마다 할 운동일은 오늘 탭이 골라 줘요.</span>
  ${button('이 플랜으로 시작', '', ic.play(17, '#fff'))}
  <div class="row g2"><div class="f1">${button('답 바꾸기', 'secondary onbody')}</div><div class="f1">${button('다른 플랜 보기', 'secondary onbody')}</div></div>
</div>`

const stickyStart = (h) => `<div style="position:absolute;left:0;right:0;bottom:0;padding:12px 20px 42px;background:var(--bgBody);z-index:6;box-shadow:0 -0.5px 0 var(--border)">${button('이 플랜으로 시작', 'large', ic.play(17, '#fff'))}</div>`
const dayHead = (d, h = 60) => `<div class="row g3">${bodyPair(d.regions, h)}<div class="col f1 g1"><span class="title3">${d.name}</span><span class="subhead sec num">약 ${d.min}분 · ${d.lines.length}가지 운동</span></div></div>`
const exRows = (d, withRest) => d.lines.map(([n, s, r, rest, note], i) => listRow({ title: n, description: withRest ? [`쉬기 ${rest >= 120 ? `${rest / 60}분` : `${rest}초`}`, note].filter(Boolean).join(' · ') : note || undefined, value: withRest ? `${s}세트 · ${r}회` : `${s}×${r}`, divider: i < d.lines.length - 1 })).join('')

// A: 지금 구조 + 아이콘 이유 줄 + Day 머리 그림 + 아래 고정 큰 버튼, 문구 줄임
const resultA = () => `${GAP_TOP}<div class="scr" style="padding-top:4px;padding-bottom:140px">
  ${section(panel(`<span class="title2">${PLAN.title}</span><span class="tx sec">${PLAN.short}</span>${cells()}`))}
  ${section(goalPanel(), { title: '목표와 빈도' })}
  ${section(panel(PLAN.reasonsShort.map(([f, r]) => `<div class="row g3"><span style="display:flex;width:20px;justify-content:center">${f(17, 'var(--textSecondary)')}</span><span class="tx f1">${r}</span></div>`).join('')), { title: '이렇게 짰어요' })}
  ${PLAN.days.map((d) => section(`<div style="padding:16px 16px 8px">${dayHead(d)}</div>${exRows(d, true)}`)).join('')}
  ${faqRowsSection()}
  <div class="row g2"><div class="f1">${button('답 바꾸기', 'plain')}</div><div class="f1">${button('다른 플랜 보기', 'plain')}</div></div>
</div>${stickyStart()}`

// B: 맨 위 hero(화면당 하나) = 플랜 요약 + Day 그림 띠, 바꾸기는 한 줄(눌러 시트), 종목 줄은 세트×횟수만
const resultB = () => `${GAP_TOP}<div class="scr" style="padding-top:4px;padding-bottom:140px">
  ${section(`<div style="position:absolute;width:180px;height:180px;right:-30px;top:-40px;border-radius:999px;background:var(--heroDecor)"></div>${panel(`<span class="subhead">처음 · 근비대</span><span class="title1" style="color:#fff">전신 A/B</span><span class="subhead">${PLAN.short}</span>
    <div class="row" style="gap:10px">${PLAN.days.map((d) => `<div class="col" style="align-items:center;gap:4px">${bodyPair(d.regions, 76, 'var(--bgSurface)')}<span class="caption">${d.name}</span></div>`).join('')}</div>
    <div class="chips">${[[ic.calendar, '주 3회'], [ic.timer, '약 40분'], [ic.strength, '헬스장']].map(([f, l]) => badge(l, 'onhero', f(13, 'var(--accent-fill)'))).join('')}</div>`, 'padding:20px;gap:12px')}`, { cls: 'hero' })}
  ${section(listRow({ leading: `<span style="display:flex">${ic.swap(20, 'var(--textSecondary)')}</span>`, title: '목표 · 경험 · 횟수 바꾸기', description: '근비대 · 처음 · 주 3회 · 60분', chevron: true, divider: false }))}
  ${section(panel(PLAN.reasonsShort.map(([f, r]) => `<div class="row g3"><span style="display:flex;width:20px;justify-content:center">${f(17, 'var(--textSecondary)')}</span><span class="tx f1">${r}</span></div>`).join('')))}
  ${PLAN.days.map((d) => section(`<div style="padding:16px 16px 8px">${dayHead(d, 56)}</div>${exRows(d, false)}`)).join('')}
  ${faqCollapseSection(-1)}
  ${button('다른 플랜 보기', 'plain')}
</div>${stickyStart()}`
