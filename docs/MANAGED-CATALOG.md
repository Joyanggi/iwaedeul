# 공용 운동·식품 카탈로그 운영

신규 설치에는 기본 운동과 식품 스냅샷이 포함된다. 접속할 수 있으면 로그인 여부와 상관없이 Supabase의 변경분을 내려받아 기기에 저장한다. 연결이 끊겨도 마지막으로 저장된 카탈로그를 검색한다.

- Supabase Table Editor에서 catalog 스키마의 items 테이블을 연다. kind는 exercise 또는 food다. id는 운동 기록과 메뉴에 연결되므로 그대로 둔다. 이름과 출처 등 데이터는 data JSON에 있다.
- 새 항목에도 data.id를 행의 id와 같게 입력한다. 일반 등록은 revision을 비워 두면 된다. 이름 변경이나 영양값 교정은 기존 행에서 하고, 검색 결과에서 숨길 때는 active를 끈다. 수정 후에는 앱을 열거나 네트워크에 다시 연결할 때 변경 사항을 받는다. 성공한 확인 이후 15분 동안은 네트워크 요청을 재사용한다.
- 운동이 숨겨져도 기존 루틴·기록의 운동 이름과 과거 데이터는 읽을 수 있다. 식품의 영양값을 수정해도 예전에 기록한 섭취량과 영양값은 수정되지 않는다.
- 운영자 전용 테이블이다. 앱은 공개 카탈로그 변경분을 읽을 수 있다. 계정 기록과 사용자가 공개한 커뮤니티 게시물은 별도 경로를 사용한다.

번들 초기 자료를 새 프로젝트에 넣을 때는 스키마를 적용하고 `node scripts/export-catalog-baseline.mjs <임시디렉터리>`로 SQL을 만든다. 결과 파일을 이름 순으로 SQL Editor 또는 `supabase db query --remote --yes --file <파일>`로 실행한다. 기존 항목은 건너뛴다(덮어쓰려면 아래 "서버 운동 목록을 번들 새 판으로 맞추기"). 리비전 0은 현재 앱에 포함된 정확한 초기 스냅샷에만 사용한다.

## 서버 운동 목록을 번들 새 판으로 맞추기

앱 업데이트로 번들 운동 목록(이름·부위·복합/고립·별칭·숨김)이 바뀌면, 서버 `catalog.items`의 운동 행은 옛 판이다. 운영자가 번들 id 행을 고치면(숨김 포함) 옛 이름·부위가 기기로 가므로, 배포 뒤 아래 순서로 서버를 새 판에 맞춘다. **운영 DB를 바꾸므로 사람이 SQL Editor에서 직접 실행한다.**

1. 앱 업데이트가 배포된 뒤 같은 커밋에서 SQL을 만든다: `node scripts/export-catalog-baseline.mjs <임시디렉터리> --refresh-exercises`.
   운동만 `refresh-exercises-000.sql`(번들 운동 826행, 약 320KB)로 나온다. 식품은 건드리지 않는다. 몇 개로 쪼개지면 이름 순으로 실행한다.
2. SQL Editor에 붙여 실행하거나 `supabase db query --remote --yes --file <파일>`. 여러 번 실행해도 결과가 같다(바뀐 게 없으면 아무 일도 없다).
3. 서버에 없던 새 종목은 새로 들어가고(리비전 0 — 앱 번들에 이미 있다), 있던 종목은 `data`(이름·카탈로그·별칭 등)와 `active`를 번들 값으로 덮는다. **id는 바뀌지 않는다.**
   숨긴 종목(같은 운동 중복 합치기, `src/core/exerciseSearch.ts`의 `hiddenDuplicateIds`)은 `active = false`가 된다.
4. 바뀐 행은 `catalog.mark_change` 트리거가 `revision`을 올린다(`data`나 `active`가 달라진 행만). 앱은 다음에 열 때·네트워크에 다시 연결될 때 그 변경분만 받는다(한 번에 250행씩).
5. 확인: `select count(*) from catalog.items where kind='exercise' and not active;` 가 9(숨김 수와 같다), `select revision from catalog.revisions where kind='exercise';` 가 실행 전보다 커졌는지.

운영자가 Table Editor에서 손으로 고친 운동 행도 이 SQL이 번들 값으로 덮는다. 사용자의 루틴·기록은 기기·계정 쪽 데이터라 영향이 없다.
