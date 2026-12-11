"""Pick the brand foods this app wants out of the full 통합식품영양성분정보(가공식품) CSV.

The public CSV (data.go.kr, 식품의약품안전처, 이용허락범위 제한 없음) has ~335k rows, far too many for the app bundle.
Keep rows from large food makers, retail/franchise private labels and protein brands, drop rows whose
calories disagree with the macros, and write a JSON array in the same shape the importer already reads.
"""
import argparse
import csv
import json
import re
import sys
import unicodedata
from pathlib import Path

COMPANIES = (
    "씨제이제일제당", "cj제일제당", "오뚜기", "농심", "풀무원", "동원에프앤비", "동원f&b", "동원홈푸드", "동원산업", "대상",
    "롯데", "빙그레", "매일유업", "매일식품", "남양유업", "한국야쿠르트", "에치와이", "에이치와이", "삼양식품", "오리온",
    "해태", "크라운", "샘표", "사조", "하림", "동서식품", "팔도", "정식품", "일동후디스", "서울우유", "에스피씨삼립",
    "삼립", "신세계푸드", "이마트", "아워홈", "비지에프", "지에스리테일", "gs리테일", "코스트코", "홈플러스", "쿠팡",
    "한국코카콜라", "코카콜라", "하이트진로음료", "대상웰라이프", "매일헬스뉴트리션", "이그니스", "허닭", "한성기업",
    "대한제당", "파리크라상", "비알코리아", "종근당건강", "bhc", "교촌",
)
NAME_KEYWORDS = (
    "허닭", "맛있닭", "아임닭", "랩노쉬", "더단백", "하이뮨", "셀렉스", "테이크핏", "잇메이트", "칼로바이", "프로틴", "단백질",
    "뉴트리코어", "닥터유", "이지프로틴", "마이밀", "비비고", "햇반", "청정원", "백설", "고메", "곰곰", "노브랜드", "피코크",
    "커클랜드", "kirkland", "유어스", "헤이루", "세븐셀렉트",
)
OUTPUT_COLUMNS = ("식품코드", "식품명", "대표식품명", "영양성분함량기준량", "에너지(kcal)", "단백질(g)", "탄수화물(g)", "지방(g)",
                  "출처명", "제조사명", "수입업체명", "유통업체명", "식품중량", "1회 섭취참고량")


def normalized(value):
    text = unicodedata.normalize("NFKC", value or "").lower()
    return re.sub(r"주식회사|\(주\)|㈜|\(유\)|유한회사|농업회사법인|\s|[()\[\]./,·-]", "", text)


def number(value):
    return float(value) if re.fullmatch(r"[0-9]+(?:\.[0-9]+)?", value or "") else None


def wanted(row):
    companies = [normalized(row[key]) for key in ("제조사명", "수입업체명", "유통업체명") if row[key] and row[key] != "해당없음"]
    if any(company.startswith(key) or (len(key) >= 4 and key in company) for company in companies for key in COMPANIES):
        return True
    name = normalized(row["식품명"])
    return any(normalized(key) in name for key in NAME_KEYWORDS)


def energy_consistent(row):
    kcal, protein, carbs, fat = (number(row[key]) for key in ("에너지(kcal)", "단백질(g)", "탄수화물(g)", "지방(g)"))
    if kcal is None:
        return False
    if None in (protein, carbs, fat):
        return True
    estimate = 4 * protein + 4 * carbs + 9 * fat
    # Fibre, polyols and alcohol shift the estimate; ±15% or 10 kcal of label rounding is the agreed tolerance.
    return abs(kcal - estimate) <= max(0.15 * estimate, 10)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("csv", type=Path)
    options = parser.parse_args()
    csv.field_size_limit(10**9)
    selected, total, off_energy = [], 0, 0
    with options.csv.open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            total += 1
            if not row["식품코드"].startswith("P") or not wanted(row):
                continue
            if not energy_consistent(row):
                off_energy += 1
                continue
            selected.append({key: row[key] for key in OUTPUT_COLUMNS})
    options.output.write_text(json.dumps(selected, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{total:,} rows, {len(selected):,} selected, {off_energy:,} dropped for energy mismatch", file=sys.stderr)


if __name__ == "__main__":
    main()
