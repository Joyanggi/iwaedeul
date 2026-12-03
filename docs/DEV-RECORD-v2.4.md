# v2.4 계정·동기화 개발 기록

PLAN v2.0의 4.3절과 PLAN v1.22의 TT1~TT3를 네이티브 앱에 적용했다. 기준은 PR #67까지 머지된 `main` `86c8458`이다.

| 작업 | 구현과 검증 |
|---|---|
| TT1 행 단위 동기화 | SQLite 장부·서버 커서, SHA-256, 마지막 업로드 우선, 대량 삭제 보류. 메모리 SQLite 두 대가 가짜 서버를 통해 같은 기록으로 수렴하고, 받을 도중 바뀐 기기 기록은 보존되는 것을 확인했다. |
| TT2 서버와 인증 | `supabase/migrations/20261203064800_native_sync.sql`에 계정별 RLS, 서버 시각, 계정 삭제 함수. REST 모킹으로 페이지 경계·배치·오류·인증 헤더를 검사했다. 앱은 공개용 키를 사용하고 로그인 세션은 SecureStore에 둔다. |
| TT3 앱에서 사용 | 설정 계정 카드, 로그인·가입, 처음 연결의 합치기/받기, 포그라운드 및 편집 뒤 동기화, 전체 백업 복원과 홈 안내를 연결했다. 사용자 결정에 따라 로그아웃은 로그인 세션만 지우며 기기 기록과 장부를 남긴다. |
| TT4 Gist 제거 | 사용자의 요청으로 Gist 업로드·가져오기 화면과 토큰을 제거했다. 예전 Gist에서 내려받은 JSON은 데이터 파일 메뉴에서 복원할 수 있다. |

PLAN v2.0에서 기기마다 다를 수 있는 테마를 동기화에서 제외했다. 짐박스 번들, Gist 설정과 부기, 운동 신호 설정도 기기에 둔다. SHA-256은 이 체크아웃에 이미 설치된 node-forge 1.4.4로 계산하고 Node의 SHA-256으로 한글과 이모지 입력을 대조했다. Expo Crypto를 새로 내려받는 요청은 npm 레지스트리 DNS 오류가 났다.

| 검증 | 결과 |
|---|---|
| 흔적·경계·린트·Knip·타입·테스트·iOS Hermes 번들 | `TZ=UTC npm run check` 통과. 테스트 75파일 / 1,559개 |
| Android Hermes 번들 | `npx expo export --platform android` 통과 |
| 결함 복원 | 비밀 설정 차단, 수신 중 편집 보호, 로그아웃 장부 보존을 각각 제거하면 해당 테스트가 실패했다. 세 건 모두 원상복구 후 통과했다. |
| Stryker 변이 테스트 | 샌드박스가 테스트 러너의 로컬 소켓 열기를 거부해 종료했다(`listen EPERM`). |
| Supabase와 실기기 | 실제 프로젝트에 SQL을 적용하고 앱의 공개용 연결값을 제공한 뒤 F15~F17을 확인해야 한다. Android 설치 빌드는 로컬 JDK와 Android SDK가 필요하다. |

R1은 SQLite에 별도 테이블만 추가했다. R3은 비밀값을 SecureStore에서 읽고 SQLite 쓰기·가져오기·백업·동기화에서 차단한다. R5의 커서는 서버 UTC 시각으로 계산하며 운동·식단의 날짜 처리와 판정은 유지한다.

인증 오류 매핑과 정책 근거는 [Supabase Auth 오류 코드](https://supabase.com/docs/guides/auth/debugging/error-codes)와 [Supabase Data API 보안](https://supabase.com/docs/guides/api/securing-your-api)을 참조했다.

Supabase GitHub 연동이 읽도록 SQL을 시간순 마이그레이션에 두었다. 로컬 PostgreSQL에서 적용을 두 번 실행했고 익명 조회 거부, 두 계정의 읽기·쓰기 분리, 서버 갱신 시각, 자기 계정 삭제 후 다른 계정 기록 보존을 확인했다.
