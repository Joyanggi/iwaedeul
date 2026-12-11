# 운동 카탈로그 출처

[Free Exercise DB의 고정 버전](https://github.com/yuhonas/free-exercise-db/tree/f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5)의 종목명, 기구, 난이도, 주동근과 보조근을 사용한다. [The Unlicense](https://github.com/yuhonas/free-exercise-db/blob/f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5/LICENSE.md)를 따른다. 사진과 자세 설명은 포함하지 않는다.

루틴이 반복과 세트로 기록되는 점을 고려해 유산소와 스트레칭 범주를 제외했다. 대표 종목에는 한국어 이름과 원문 검색어를 함께 제공한다. 기존 종목과 동작이 같은 항목은 기존 ID를 재사용한다. 신규 ID는 원본 ID를 소문자와 하이픈으로 변환해 `library-`를 붙였다. 다음 갱신에서 이름이나 검색어를 바꾸더라도 이미 배포된 ID는 유지한다.

이왜들이 별도로 작성한 펜듈럼 스쿼트, 벨트 스쿼트, 브이 스쿼트, 어시스티드 딥스는 `iwaedeul-` ID를 쓴다. 동작과 장비는 제조사 장비 설명에서 확인했다. [Hammer Strength 장비 카탈로그](https://www.lifefitness.com.au/wp-content/uploads/2025/04/LF-HS_ProductCatalogue_2025_low-res.pdf#page=70) · [Select Assist Dip Chin](https://www.lifefitness.com/en-us/catalog/strength-training/selectorized/hammer-strength-select-assist-dip-chin)

불가리안 스플릿 스쿼트, 언더그립 시티드 로우는 일반 운동 이름으로 이왜들이 작성했다(`iwaedeul-` ID). 외부 문구 없음.

## v2.9 보강 (2026-12-11)

### 이름

- 모든 종목의 `name`은 한국 헬스장에서 부르는 한국어 대표 이름이다(기구 + 동작, 예: 바벨 디클라인 벤치프레스). 이왜들이 지었고 외부 문구를 옮기지 않았다.
- `catalog.aliases`의 **첫 항목이 영어 대표 이름**이다. Free Exercise DB 종목은 원본 `name`, 이왜들 종목은 일반 영어 이름, 회사별 머신은 공식 제품 이름이다. 나머지 항목은 같은 운동의 다른 이름(헬스장 용어·흔한 표기 차이·옛 표시 이름)이다. 띄어쓰기만 다른 이름은 검색이 지우므로 넣지 않는다.
- 이미 배포된 id는 그대로다. 기기에 저장된 번들 행은 다음 실행 때 새 이름·카탈로그로 맞춰진다(`installExerciseLibrary`). 내 종목(`custom`)은 건드리지 않는다.

### 복합·고립 (`catalog.mechanic`)

다관절 동작은 `compound`, 단관절 동작은 `isolation`이다. Free Exercise DB 고정 버전의 `mechanic` 값을 그대로 쓰고, 값이 비었거나 원본 설명(instructions)의 관절 동작과 어긋나는 25종목만 고쳤다.

| 고친 값 | 종목(`library-` 뒤) | 근거(원본 설명의 관절 동작) |
| --- | --- | --- |
| isolation | back-flyes-with-bands, decline-dumbbell-flyes, incline-dumbbell-flyes, incline-dumbbell-flyes-with-a-twist, cross-over-with-bands | 플라이: 팔꿈치 각도 고정, 어깨 수평 모음·벌림만 |
| isolation | front-raise-and-pullover, straight-arm-dumbbell-pullover, bent-arm-barbell-pullover, bent-arm-dumbbell-pullover, wide-grip-decline-barbell-pullover | 풀오버: "팔 각도를 유지한 채" 어깨 굽힘·폄만 |
| isolation | barbell-incline-shoulder-raise | 견갑 내밂만 |
| isolation | glute-kickback, hip-extension-with-bands, reverse-hyperextension | 엉덩관절 폄만(무릎 고정) |
| isolation | hip-flexion-with-band | 엉덩관절 굽힘만 |
| isolation | high-cable-curls | 팔꿈치 굽힘만 |
| isolation | cable-internal-rotation, external-rotation-with-band | 어깨 회전만 |
| compound | lying-cambered-barbell-row, alternating-kettlebell-row, incline-bench-pull | 로우: 어깨 폄 + 팔꿈치 굽힘 |
| compound | carioca-quick-step, single-cone-sprint-drill, double-kettlebell-windmill, kettlebell-figure-8 | 원본 값 없음. 달리기·엉덩관절 접기 + 팔 동작(같은 원본의 kettlebell-windmill과 같게) |

`kneeling-arm-drill`(팔 흔들기 드릴)과 `side-bridge`(정적 버티기)는 관절 동작이 없어 정하지 않고 비웠다. 앱은 비면 고립으로 본다.
번들 종목(`exercises.json`)과 이왜들 종목은 같은 기준으로 이왜들이 정했다.

### 부위 수정

주동근·보조근은 Free Exercise DB 값을 쓰되, 아래만 근거로 고쳤다. 보조근은 새 루틴 줄의 보조 부위가 되어 주간 볼륨에 잡히므로, 훈련 자극이 확인되지 않는 근육은 뺀다.

| 종목 | 바꾼 것 | 근거 |
| --- | --- | --- |
| 바벨 백·프런트·풀 스쿼트, 스미스머신 스쿼트, 고블릿 스쿼트, 프런트 스쿼트(클린 그립), 올림픽 스쿼트 | 보조 햄스트링 뺌, 내전근 더함 | Kubo, Ikebukuro, Yata (2019) Eur J Appl Physiol 119:1933–1942 — 10주 스쿼트 훈련 MRI에서 햄스트링 부피는 변하지 않고 내전근·대둔근이 커짐 ([논문](https://link.springer.com/doi/10.1007/s00421-019-04181-y)) |
| 덤벨 스쿼트, 저처 스쿼트, 핵 스쿼트(머신·내로우), 라잉 스쿼트 머신, 보디웨이트·맨몸 스쿼트 | 보조 햄스트링 뺌 | 같은 근거(무릎·엉덩관절을 함께 펴는 스쿼트 동작) |
| 레그프레스(일반·내로우·스미스) | 보조 햄스트링 뺌 | Escamilla 외 (2001) Med Sci Sports Exerc 33(9):1552–1566 — 레그프레스의 햄스트링 활동은 스쿼트보다도 낮음 ([초록](https://pubmed.ncbi.nlm.nih.gov/11528346/)) |
| 바벨 힙 쓰러스트, 바벨 글루트 브리지, 루마니안 데드리프트 | 보조 종아리 뺌 | 발목 관절 동작이 없다(종아리 근육은 발목을 굽히고 편다). Contreras 외 (2015) J Appl Biomech — 힙 쓰러스트 근전도는 대둔근·대퇴이두·외측광근으로 측정 ([초록](https://pubmed.ncbi.nlm.nih.gov/26214739/)) |
| 바벨 데드리프트, 밴드·체인·디피싯·액슬바·리버스 밴드 데드리프트 | 주동근 허리 → 허리·둔근·햄스트링 | 데드리프트는 엉덩관절·무릎 폄 동작이라 엉덩관절 신전근이 주동근이다. 근전도 체계적 고찰(Martín-Fuentes 외 2020, PLoS One)은 척추기립근 활동이 대둔근·대퇴이두보다 높다고 보고하므로 허리도 주동근에 남긴다 ([논문](https://pmc.ncbi.nlm.nih.gov/articles/PMC7046193/)). 첫 칸을 허리로 둔 것은 부위 메달이 첫 칸으로 지난 기록을 세기 때문이다(바꾸면 이미 받은 메달이 달라진다) |
| 바벨 스텝업, 바벨 벤트암 풀오버, 클린 앤 프레스, 허들 홉, 스내치 데드리프트, 스플릿 스내치 | 보조근에 겹친 주동근 뺌 | 원본 데이터의 중복 |

런지·스플릿 스쿼트·스텝업의 햄스트링, 스쿼트·레그프레스의 종아리는 빼야 한다는 직접 근거(훈련 연구)를 찾지 못해 그대로 두었다.

### 새 종목 (이왜들 작성, `iwaedeul-` ID)

| 종목 | 넣은 이유 |
| --- | --- |
| 케틀벨 스윙 | 가장 흔한 케틀벨 동작인데 원암 스윙만 있었다 |
| 랜드마인 프레스 | 랜드마인을 두는 헬스장이 흔하고, 어깨가 불편할 때 쓰는 프레스 |
| 스미스머신 슈러그 | 스미스 비하인드 슈러그만 있었다 |
| 힙 쓰러스트 머신 | 힙 쓰러스트 전용 머신이 흔하다 |
| 스미스머신 힙 쓰러스트 | 바벨 대신 스미스로 하는 경우가 흔하다 |
| 덤벨 워킹 런지 | 바벨·맨몸 워킹 런지만 있었다 |
| 레터럴 레이즈 머신 | 측면 어깨 머신이 없었다 |
| 로터리 토르소 머신 | 셀렉터 라인에 거의 늘 있는 머신 |
| 시티드 레그프레스 머신 | 수평형(셀렉터) 레그프레스가 없었다 |
| 리버스 핵 스쿼트 | 핵 스쿼트 머신에서 흔히 하는 변형 |
| 백 익스텐션 머신 | 셀렉터 허리 머신이 없었다 |
| 케이블 Y 레이즈 | 케이블 어깨 운동으로 흔하다 |
| 베이지안 케이블 컬 | 케이블 이두 운동으로 흔하다 |
| 케이블 트라이셉스 킥백 | 덤벨 킥백만 있었다 |
| 케이블 힙 어브덕션 | 케이블 힙 어덕션만 있었다 |

부위·복합/고립은 위 기준(관절 동작)으로 정했고 동작 요령 문구(`cueTip`)는 비웠다.

### 회사별 머신 (이왜들 작성, `iwaedeul-<회사>-<제품>` ID)

기구마다 무게 저항(지렛대·캠)이 달라 같은 동작의 일반 종목과 기록을 섞지 않도록 **별개 종목**으로 둔다. 일반 종목과 잇는 칸은 만들지 않았다 — 지금 그 연결을 읽는 기능이 없고, 일반 동작 이름은 별칭으로 검색된다. 공식 제품 페이지에서 확인되는 제품만 넣었고, 회사 이름은 기구 이름의 일부로만 쓴다(로고·사진·설명문 없음). 부위·복합/고립은 동작 기준으로 이왜들이 정했다.

| 회사 | 종목 | 출처 |
| --- | --- | --- |
| Hammer Strength (Life Fitness) | ISO-Lateral Bench Press · Incline Press · Decline Press · Wide Chest · Super Incline Press · Shoulder Press · Front Lat Pulldown · Row · Low Row · High Row · D.Y. Row · Leg Extension · Kneeling Leg Curl, Plate-Loaded Hack Squat · Linear Leg Press | [Plate Loaded 카탈로그](https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded), [ISO-Lateral Row](https://www.lifefitness.com/en-eu/catalog/strength-training/plate-loaded/plate-loaded-iso-lateral-row), [Bench Press](https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/plate-loaded-iso-lateral-bench-press), [Low Row](https://lifefitness.com/en-eu/catalog/strength-training/plate-loaded/plate-loaded-iso-lateral-low-row), [Front Lat Pulldown](https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/plate-loaded-iso-lateral-front-lat-pulldown), [Super Incline Press](https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/plate-loaded-iso-lateral-super-incline-press), [Hack Squat](https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/hack-squat), [Linear Leg Press](https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/plate-loaded-linear-leg-press), [2025 카탈로그 PDF](https://www.lifefitness.com.au/wp-content/uploads/2025/04/LF-HS_ProductCatalogue_2025_low-res.pdf) |
| Panatta | Super Lat Pulldown Circular · Super Rowing · Super Low Row · Super High Row · Super Pullover Machine | [Super Lat Pulldown Circular](https://www.panattasport.com/en/free-weight-special/super-lat-pulldown-circular/), [Super Rowing](https://www.panattasport.com/en/free-weight-special/super-rowing/), [Super Low Row](https://www.panattasport.com/en/free-weight-special/super-low-row/), [Super High Row](https://www.panattasport.com/en/free-weight-special/super-high-row/), [Super Pullover](https://www.panattasport.com/en/free-weight-special/super-pullover-machine/) |
| Technogym | Pure Strength Chest Press · Incline Chest Press · Row · Shoulder Press | [Pure Strength](https://www.technogym.com/en-US/category/pure-strength/), [Chest Press](https://www.technogym.com/en-US/product/pure-strength-chest-press_MG05.html), [Incline Chest Press](https://www.technogym.com/en-US/product/pure-strength-incline-chest-press_MG15.html) |
| gym80 | Pure Kraft Pendulum Squat · 45 Degrees Linear Leg Press · Leg Extension | [Pendulum Squat 4353N](https://gym80.de/en/product/4353n/), [45° Linear Leg Press 4023](https://gym80.de/en/product/4023/), [Leg Extension 4336N](https://gym80.de/en/product/4336n/) |
| Nautilus (Core Health & Fitness) | Leverage Incline Press · Incline Lever Row · Leverage Low Row | [Incline Press](https://www.corehandf.com/products/nautilus-leverage-incline-press), [Incline Lever Row](https://www.corehandf.com/products/nautilus-plate-loaded-incline-lever-row), [Low Row](https://www.corehandf.com/products/nautilus-leverage-low-row) |
| Precor | Discovery Plate Loaded Incline Lever Row · Low Row | [DPL0311](https://www.precor.com/en-US/products/DPL0311), [DPL0308](https://www.precor.com/en-US/products/DPL0308) |
| Matrix | Magnum Hack Squat · Incline Bench Press | [Hack Squat MG-PL71](https://us.matrixfitness.com/eng/strength/plate-loaded/mg-pl71-hack-squat), [Plate Loaded 카탈로그](https://us.matrixfitness.com/eng/strength/catalog?modalities=plate-loaded) |

Cybex는 현행 공식 제품 페이지를 찾지 못했고(단종 라인 매뉴얼만 확인) 넣지 않았다. Life Fitness 자체 셀렉터 라인은 일반 머신 종목과 이름이 같아 따로 두지 않았다.

### 별칭 (같은 운동의 다른 이름)

인기 종목 약 190개에 별칭을 더했다. 종류는 네 가지다: ① 줄임말(벤프·숄프·랫풀·레그익스·사레레) ② 다르게 부르는 말(광배 풀다운·사이드 레이즈·철봉 레그레이즈) ③ 흔한 표기 차이(렛풀다운·래터럴·프론트·푸쉬업·브릿지·고블렛·프리쳐) ④ 영어 다른 이름(Pulldown, Side Raise, Overhead Press, Hex Bar Deadlift, GHR). 표기 차이 중 레터럴·프런트·랫풀·푸시업·푸시다운·브리지는 이름에서 기계적으로 만들었다(`일반 이름 → 변형`). 띄어쓰기·대소문자·하이픈 차이는 검색이 지우므로 넣지 않았다(`normalizeCatalogSearch`). 렛/랫 같은 글자 바꿈은 검색이 처리하지 않아 별칭으로 둔다.

- **한 이름은 한 종목에만.** 별칭이 다른 종목의 이름·짧은 이름·별칭과 정확히 같으면 테스트(`exerciseCatalogData.test.ts`)가 막는다. 일반 동작 이름이 여러 변형에 걸치면 대표 일반 종목에만 둔다(예: 숄프 → 숄더프레스 머신, 짧은 이름이 `숄더프레스`인 종목; 덤벨 쪽은 덤벨 숄프).
- **직접 확인한 쓰임:** 숄프·사레레는 실제 운동 후기 글에서 확인했다([Blind 헬스·다이어트 글](https://www.teamblind.com/kr/post/오어완1월결산-JwPVAgOm)). 풀다운·랫 풀다운은 한국어 운동 사전 앱 표기에서 확인했다([Lyfta 풀다운](https://www.lyfta.app/ko/exercise/pulldown-7k), [Fitwill 케이블 와이드 그립 랫 풀다운](https://fitwill.app/ko/exercise/2291/cable-wide-grip-lat-pulldown/)). 해머스트렝스 제품 이름(Plate-Loaded를 뺀 짧은 이름)은 제조사 페이지([Life Fitness Hammer Strength](https://www.lifefitness.com/en-us/brands/hammer-strength))에서, 파나타·노틸러스 한글 표기는 위 제품 출처와 업계에서 쓰는 표기를 따랐다.
- **그 밖의 줄임말·표기 차이는** 한국 헬스장·트레이너 자료·커뮤니티에서 흔히 쓰는 말로, 이왜들이 정했다. 온라인에서 정의를 직접 확인하지 못한 항목(벤프·레그익스·랫풀·렛풀 같은 줄임말, 로만 체어, 슬레드, 컨센 컬, 프리쳐 등)은 사람이 보고 틀린 것을 뺄 수 있게 이 문서에 밝혀 둔다. 외부 문구는 옮기지 않았다.
- 틀린 철자를 새로 만들지 않았다. 철자 변형은 이미 널리 쓰이는 것만(레터럴/래터럴, 프런트/프론트, 랫풀/렛풀, 푸시업/푸쉬업, 고블릿/고블렛, 프리처/프리쳐, 노틸러스/너틸러스). `프래스` 같은 드문 오기는 근거를 찾지 못해 넣지 않았다.

### 쓰지 않은 데이터

wger(CC-BY-SA)·ExerciseDB 등 공유·상업 조건이 있는 데이터베이스는 복사하지 않았다. 논문은 사실 확인에만 썼고 문장을 옮기지 않았다.

## 같은 운동 중복 합치기 (2026-12-11)

같은 동작·같은 기구가 두 종목으로 있던 것은 대표 하나만 목록에 두고 나머지는 숨겼다(`hiddenDuplicateIds`). 이미 배포된 id라 행은 남는다 — 루틴·기록이 가리켜도 이름이 보인다. 숨긴 종목의 이름은 대표의 `catalog.aliases`로 옮겼다. **기구가 다르면 합치지 않는다**(레버·플레이트 로드 머신과 셀렉터 머신, 밴드 보조와 어시스티드 머신, 바벨과 밴드+바벨 스쿼트 등).

| 대표(보임) | 숨긴 것 | 대표를 고른 이유 | 옮긴 별칭 |
| --- | --- | --- | --- |
| 맨몸 스쿼트 `iwaedeul-bodyweight-squat` | 보디웨이트 스쿼트 `library-bodyweight-squat` | 헬스장에서 "맨몸 스쿼트"가 흔한 이름, 요령 문구·0kg 허용이 있다 | 보디웨이트·바디웨이트 스쿼트 |
| 인버티드 로우 `iwaedeul-inverted-row` | 인버티드 로우 (바벨) `library-inverted-row` | 기구(맨몸)·주동근(등 두께)이 채워져 있다. 숨긴 쪽은 기구가 비어 있었다 | 인버티드 로우 (바벨), 바벨 인버티드 로우 |
| 케이블 리어델트 플라이 `cable-rear-delt-fly` | 케이블 크로스 리어델트 플라이 `library-cable-rear-delt-fly` | 주동근이 후면어깨(숨긴 쪽은 뭉뚱그린 "어깨"), 요령 문구 있음 | Cable Rear Delt Fly, 케이블 크로스 리어델트 플라이 |
| 암 풀다운 `arm-pulldown` | 스트레이트 암 풀다운 `library-straight-arm-pulldown` | 짧고 흔한 이름, 요령 문구·시작 무게 있음 | 스트레이트 암 풀다운, Straight-Arm Pulldown, 케이블 암 풀다운, 케이블 풀오버 |
| 펙덱 플라이 `pec-deck-fly` | 버터플라이 머신 `library-butterfly` | 대체 운동(substitutes)·시작 무게가 이 종목에 걸려 있다. 두 이름 모두 찾힌다 | Butterfly, Butterfly Machine, 버터플라이, 버터플라이 머신 |
| 스미스머신 디클라인 프레스 `library-decline-smith-press` | 스미스머신 디클라인 벤치프레스 `library-smith-machine-decline-press` | 같은 줄의 스미스머신 인클라인 프레스와 이름 규칙이 같다. 데이터가 같다 | Smith Machine Decline Press, 스미스(머신) 디클라인 벤치프레스 |
| 케이블 로프 오버헤드 트라이셉스 익스텐션 `library-cable-rope-overhead-triceps-extension` | 케이블 로프 오버헤드 익스텐션 (스탠딩) `library-triceps-overhead-extension-with-rope` | 부위를 이름에 적었다. 데이터가 같다 | Triceps Overhead Extension with Rope, Overhead Rope Triceps Extension, (케이블 로프) 오버헤드 익스텐션 |
| 뉴트럴그립 랫풀다운 `neutral-lat-pulldown` | 브이바 랫풀다운 `library-v-bar-pulldown` | V바 손잡이로 잡는 그립이 뉴트럴 그립이다. 요령 문구·시작 무게 있음 | V-Bar Pulldown, 브이바 랫(렛)풀다운, V바 풀다운 |

이미 숨겨 둔 `library-thigh-adductor`(→ 힙 어덕션 머신)는 그대로다. 어시스트 풀업이라는 이름은 머신 종목(`assisted-pullup`)에만 둔다 — 밴드 보조 풀업(`library-band-assisted-pull-up`)은 기구가 달라 따로 보이고, 둘 다 "어시스트 풀업"에 맞던 별칭을 밴드 쪽에서 뺐다.
