"""Build the read-only food catalog from public data.go.kr JSON exports."""
import argparse
import json
import re
import sqlite3
import unicodedata
from contextlib import closing
from pathlib import Path

COLUMNS = {
    "FOOD_CD": "식품코드",
    "FOOD_NM": "식품명",
    "FOOD_LV4_NM": "대표식품명",
    "NUT_CON_SRTR_QUA": "영양성분함량기준량",
    "ENERC": "에너지(kcal)",
    "PROT": "단백질(g)",
    "CHOCDF": "탄수화물(g)",
    "FATCE": "지방(g)",
    "REST_NM": "업체명",
    "SRC_NM": "출처명",
    "MFR_NM": "제조사명",
    "IMPT_NM": "수입업체명",
    "DIST_NM": "유통업체명",
    "FOOD_SIZE": "식품중량",
    "SERV_SIZE": "1회 섭취참고량",
}

SOURCE = {
    "식품의약품안전처": "식품의약품안전처",
    "농촌진흥청(국가표준식품성분표)": "농촌진흥청",
    "국립수산과학원(표준수산물성분표)": "국립수산과학원",
}

MAKERS = {
    "CJ제일제당": ("씨제이제일제당", "cj제일제당", "cjcheiljedang", "cj"),
    "빙그레": ("빙그레", "binggrae"),
    "매일유업": ("매일유업", "maeil"),
    "매일헬스뉴트리션": ("매일헬스뉴트리션", "maeil"),
    "일동후디스": ("일동후디스", "ildongfoodis"),
    "오리온": ("오리온", "orion"),
    "이그니스": ("이그니스", "ignis"),
    "대상웰라이프": ("대상웰라이프", "daesang"),
    "롯데웰푸드": ("롯데웰푸드", "롯데푸드", "lotte"),
    "오뚜기": ("오뚜기", "ottogi"),
    "풀무원": ("풀무원", "pulmuone"),
    "동원F&B": ("동원에프앤비", "동원f&b", "dongwon"),
    "남양유업": ("남양유업", "namyang"),
    "농심": ("농심", "nongshim"),
    "삼양식품": ("삼양식품", "samyang"),
}

PRODUCT_ALIASES = {
    "햇반": ("hetbahn", "즉석밥"),
    "비비고": ("bibigo",),
    "더단백": ("tft",),
    "셀렉스": ("selex",),
    "하이뮨": ("hiimmune",),
    "닥터유": ("dryou",),
    "랩노쉬": ("labnosh",),
    "테이크핏": ("takefit",),
    "마이밀": ("mymeal",),
    "파스퇴르": ("pasteur",),
}

BRAND_OWNERS = {
    "비비고": "CJ제일제당",
    "더단백": "빙그레",
    "셀렉스": "매일헬스뉴트리션",
    "하이뮨": "일동후디스",
    "닥터유": "오리온",
    "랩노쉬": "이그니스",
    "테이크핏": "남양유업",
    "마이밀": "대상웰라이프",
}


def read(record, key):
    value = record.get(key, record.get(COLUMNS[key]))
    return "" if value is None else str(value).strip()


def number(value):
    return float(value) if re.fullmatch(r"[0-9]+(?:\.[0-9]+)?", value) else None


def normalized(value):
    return "".join(char for char in unicodedata.normalize("NFKC", value).lower()
                   if unicodedata.category(char)[0] in ("L", "N"))


def quantity(value):
    match = re.fullmatch(r"(\d+(?:\.\d+)?)\s*(g|ml|kg|l)", unicodedata.normalize("NFKC", value), re.I)
    if not match:
        return None
    unit = match[2].lower()
    amount = float(match[1]) * (1000 if unit in ("kg", "l") else 1)
    return (amount, "g" if unit.endswith("g") else "mL") if 0 < amount <= 100_000 else None


def portion_amount(value, unit):
    parsed = quantity(value)
    return parsed[0] if parsed and parsed[1] == unit else None


def entries(inputs):
    labels_path = Path(__file__).resolve().parent.parent / "assets" / "public-food-labels.json"
    labels = {code: label for label in json.loads(labels_path.read_text(encoding="utf-8")) for code in label["codes"]}
    seen_codes = set()
    seen_values = set()
    for path in inputs:
        for record in json.loads(path.read_text(encoding="utf-8-sig")):
            code = read(record, "FOOD_CD")
            name = re.sub(r"\s*_\s*", " · ", read(record, "FOOD_NM"))
            basis = quantity(read(record, "NUT_CON_SRTR_QUA"))
            values = tuple(number(read(record, key)) for key in ("ENERC", "PROT", "CHOCDF", "FATCE"))
            if not code or not name or not basis or not any(value is not None for value in values):
                continue
            amount, unit = basis
            companies = [company for key in ("DIST_NM", "MFR_NM", "IMPT_NM", "REST_NM")
                         if (company := read(record, key)) and normalized(company) not in ("해당없음", "null")]
            companies = [company for company in companies if normalized(company)]
            brand = companies[0] if companies else ""
            packed = code.startswith("P")
            package_size = portion_amount(read(record, "FOOD_SIZE"), unit) if packed else None
            serving = portion_amount(read(record, "SERV_SIZE"), unit) if packed else None
            if package_size and serving and serving > package_size:
                serving = None
            provider = read(record, "SRC_NM")
            if provider not in SOURCE:
                continue
            source = SOURCE[provider]
            label = labels.get(code)
            source_url = None
            if label and (name, package_size, unit) == (label["name"], label["size"], label["unit"]):
                amount = package_size
                values = tuple(label[key] for key in ("kcal", "proteinG", "carbsG", "fatG"))
                source = label["source"]
                source_url = label["url"]
            representative = read(record, "FOOD_LV4_NM")
            search_name = normalized(name)
            aliases = []
            for maker, variants in MAKERS.items():
                needles = (normalized(maker), normalized(variants[0]))
                if any(any(needle in normalized(company) for needle in needles) for company in companies):
                    brand = maker
                    aliases.extend(variants)
                    break
            for product, variants in PRODUCT_ALIASES.items():
                if product in search_name:
                    aliases.extend(variants)
            for product, owner in BRAND_OWNERS.items():
                if search_name.startswith((product, f"tft{product}", f"bibigo{product}", f"cj{product}")):
                    brand = owner
                    aliases.extend(MAKERS[owner])
                    break
            if packed and unit == "mL" and any(word in search_name for word in ("프로틴", "단백질", "더단백", "하이뮨", "셀렉스", "테이크핏", "마이밀")):
                aliases += ["단백질 음료", "프로틴 음료", "프로틴 드링크"]
            if search_name.startswith("닭고기가슴"):
                aliases.append("닭가슴살")
            if search_name.startswith("달걀"):
                aliases.append("계란")
                if "삶은" in name:
                    aliases += ["삶은 달걀", "삶은 계란"]
            if search_name.startswith("멥쌀밥"):
                aliases += ["흰쌀밥", "백미밥", "공깃밥", "공기밥"]
            quantity_tags = [f"{size:g}{unit}" for size in (package_size, serving, amount) if size]
            search_text = " ".join(dict.fromkeys(normalized(field) for field in
                                                  (name, brand, representative, *aliases, *quantity_tags) if field))
            visible = (name, brand, amount, unit, *values, source, int(packed), package_size, serving, source_url)
            if code in seen_codes or visible in seen_values:
                continue
            seen_codes.add(code)
            seen_values.add(visible)
            yield (code, *visible, search_name, search_text)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("exports", type=Path, nargs="+")
    options = parser.parse_args()
    temporary = options.output.with_suffix(".tmp")
    if temporary.exists():
        raise FileExistsError(temporary)
    try:
        with closing(sqlite3.connect(temporary)) as db, db:
            db.execute("""CREATE TABLE catalog_foods (
              id TEXT PRIMARY KEY, name TEXT NOT NULL, brand TEXT NOT NULL, basis REAL NOT NULL,
              unit TEXT NOT NULL CHECK(unit IN ('g','mL')), kcal REAL, proteinG REAL, carbsG REAL, fatG REAL,
              source TEXT NOT NULL, packaged INTEGER NOT NULL, packageSize REAL, serving REAL, sourceUrl TEXT,
              search_name TEXT NOT NULL, search_text TEXT NOT NULL
            ) WITHOUT ROWID""")
            db.executemany("INSERT INTO catalog_foods VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", entries(options.exports))
            count = db.execute("SELECT COUNT(*) FROM catalog_foods").fetchone()[0]
            if count == 0:
                raise ValueError("No usable foods in the input")
        temporary.replace(options.output)
        print(f"{count:,} catalog foods")
    finally:
        temporary.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
