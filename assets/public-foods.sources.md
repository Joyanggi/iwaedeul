# 공용 음식 데이터

2026-12-04에 내려받은 공공데이터포털 [음식 표준데이터](https://www.data.go.kr/data/15100070/standard.do)와 [원재료성식품 표준데이터](https://www.data.go.kr/data/15100065/standard.do)를 사용한다. 원본 출처는 식품의약품안전처, 농촌진흥청, 국립수산과학원이다. [공공데이터포털 이용정책](https://www.data.go.kr/ugs/selectPortalPolicyView.do)에 따라 출처를 검색 결과에 표시한다.

원본의 기준량과 단위, 칼로리, 탄수화물·단백질·지방을 저장한다. 중복 표시 항목은 통합하며 빈 영양값은 미입력으로 둔다. 검색을 위해 일부 식품에 한국어 별칭을 추가했다. 앱은 실제로 입력한 양을 원본 기준량과 같은 단위로만 환산한다.

공공데이터포털 각 페이지에서 JSON을 내려받은 뒤 `python3 scripts/import-food-catalog.py --output assets/public-foods-2026-12.db 음식.json 원재료.json`으로 빌드한다. 데이터 갱신 시에는 새 버전의 파일명으로 내보내고 앱의 파일 참조도 바꾼다.
