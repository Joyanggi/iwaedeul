# 공용 운동·식품 카탈로그 운영

신규 설치에는 기본 운동과 식품 스냅샷이 포함된다. 접속할 수 있으면 로그인 여부와 상관없이 Supabase의 변경분을 내려받아 기기에 저장한다. 연결이 끊겨도 마지막으로 저장된 카탈로그를 검색한다.

- Supabase Table Editor에서 catalog 스키마의 items 테이블을 연다. kind는 exercise 또는 food다. id는 운동 기록과 메뉴에 연결되므로 그대로 둔다. 이름과 출처 등 데이터는 data JSON에 있다.
- 새 항목에도 data.id를 행의 id와 같게 입력한다. 일반 등록은 revision을 비워 두면 된다. 이름 변경이나 영양값 교정은 기존 행에서 하고, 검색 결과에서 숨길 때는 active를 끈다. 수정 후에는 앱을 열거나 네트워크에 다시 연결할 때 변경 사항을 받는다. 성공한 확인 이후 15분 동안은 네트워크 요청을 재사용한다.
- 운동이 숨겨져도 기존 루틴·기록의 운동 이름과 과거 데이터는 읽을 수 있다. 식품의 영양값을 수정해도 예전에 기록한 섭취량과 영양값은 수정되지 않는다.
- 운영자 전용 테이블이다. 앱은 공개 카탈로그 변경분을 읽을 수 있다. 계정 기록과 사용자가 공개한 커뮤니티 게시물은 별도 경로를 사용한다.

## 식품: 새 번들 DB에 서버 기준 목록 맞추기

앱에 새 식품 번들(`assets/public-foods-*.db`)을 넣으면 서버 food 행도 맞춘다. 안 맞추면 서버의 옛 값이 새 번들을 덮는다(운영자가 행을 고칠 때 기기로 간다).

1. 앱 새 버전을 내기 **전에** 만든다: `node scripts/export-catalog-baseline.mjs <빈 디렉터리> --update --kind=food`. 2026-12 번들(brands) 기준 98,505행, 파일 57개(약 38MB)다.
2. 사람이 이름 순으로 한 파일씩 실행한다. SQL Editor에 붙이거나 `for f in <디렉터리>/baseline-*.sql; do supabase db query --remote --yes --file "$f" || break; done`. 같은 파일을 다시 실행해도 바뀌는 행이 없다.
3. 동작: 서버에 없는 id는 리비전 0으로 들어간다(번들로 기기에 이미 있다). 같은 id는 data가 번들과 다를 때만 번들 값으로 덮으므로 운영자가 고친 값도 덮인다. 이때 `catalog.mark_change` 트리거가 리비전을 올려 그 행이 옛 번들 기기에 변경분으로 간다(새 번들 기기는 같은 값을 다시 저장할 뿐이다). data가 같은 행은 건드리지 않는다. 서버가 옛 번들(74,403행)로 채워져 있고 운영자가 고친 행이 없으면 새 행 24,093개만 리비전 0으로 들어가고 바뀌는 행은 0개다(옛 74,403행의 값은 새 번들과 같다). 운영자가 고친 행 수만큼만 리비전이 올라 기기가 받는다. 만든 SQL이 이름 순 파일로 98,505행을 모두 다시 보내는 것은 그 고친 행을 되돌리기 위해서다.
4. `active`는 건드리지 않는다. 운영자가 숨긴 행은 값만 맞고 숨김으로 남는다. 번들에 없는 서버 행은 지우지 않는다(삭제는 트리거가 막는다. 숨기려면 active를 끈다).

`--update`가 없으면 기존 방식(같은 id는 건너뜀)이고, `--kind=exercise`로 운동만 만들 수도 있다. 출력 디렉터리에 `baseline-*.sql`이 이미 있으면 스크립트가 멈춘다.

## 운동: 서버 운동 목록을 번들 새 판으로 맞추기

앱 업데이트로 번들 운동 목록(이름·부위·복합/고립·별칭·숨김)이 바뀌면 서버 `catalog.items`의 운동 행은 옛 판이다. 운영자가 번들 id 행을 고치면(숨김 포함) 옛 이름·부위가 기기로 가므로, 배포 뒤 아래 순서로 서버를 새 판에 맞춘다. **운영 DB를 바꾸므로 사람이 SQL Editor에서 직접 실행한다.**

1. 앱 새 버전을 낸 뒤 같은 커밋에서 만든다: `node scripts/export-catalog-baseline.mjs <빈 디렉터리> --update --kind=exercise`. 번들 운동 826행이 `baseline-000.sql` 파일 하나(약 320KB)로 나온다. 식품은 건드리지 않는다.
2. SQL Editor에 붙여 실행하거나 `supabase db query --remote --yes --file <디렉터리>/baseline-000.sql`. 같은 파일을 다시 실행해도 바뀌는 행이 없다.
3. 동작: 서버에 없는 id는 리비전 0으로 들어간다(번들에 이미 있다). 같은 id는 `data`(이름·카탈로그·별칭 등)나 `active`가 번들과 다를 때만 번들 값으로 덮는다 — 운영자가 Table Editor에서 고친 운동 행도 덮인다. **id는 바뀌지 않는다.** 바뀐 행은 `catalog.mark_change` 트리거가 `revision`을 올려 기기가 변경분으로 받는다(앱을 열 때·다시 연결할 때, 한 번에 250행씩).
4. 운동은 식품과 달리 `active`도 맞춘다: 같은 운동 중복 합치기로 숨긴 종목(`src/core/exerciseSearch.ts`의 `hiddenDuplicateIds`, 9개)은 `active = false`가 된다. 사용자의 루틴·기록은 기기·계정 쪽 데이터라 영향이 없고, 숨긴 종목을 쓰는 기존 루틴·기록도 이름이 그대로 보인다.
5. 확인: `select count(*) from catalog.items where kind='exercise' and not active;` 가 9, `select revision from catalog.revisions where kind='exercise';` 가 실행 전보다 커졌는지.

번들 초기 자료를 새 프로젝트에 넣을 때는 스키마를 적용하고 `node scripts/export-catalog-baseline.mjs <임시디렉터리>`로 SQL을 만든다. 결과 파일을 이름 순으로 SQL Editor 또는 `supabase db query --remote --yes --file <파일>`로 실행한다. 기존 항목은 건너뛴다(덮어쓰려면 아래 식품·운동 절의 `--update`). 리비전 0은 현재 앱에 포함된 정확한 초기 스냅샷에만 사용한다.
