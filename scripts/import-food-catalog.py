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
}

SOURCE = {
    "식품의약품안전처": "식품의약품안전처",
    "농촌진흥청(국가표준식품성분표)": "농촌진흥청",
    "국립수산과학원(표준수산물성분표)": "국립수산과학원",
}


def read(record, key):
    value = record.get(key, record.get(COLUMNS[key]))
    return "" if value is None else str(value).strip()


def number(value):
    return float(value) if re.fullmatch(r"[0-9]+(?:\.[0-9]+)?", value) else None


def normalized(value):
    return "".join(char for char in unicodedata.normalize("NFKC", value).lower()
                   if unicodedata.category(char)[0] in ("L", "N"))


def entries(inputs):
    seen_codes = set()
    seen_values = set()
    for path in inputs:
        for record in json.loads(path.read_text(encoding="utf-8-sig")):
            code = read(record, "FOOD_CD")
            name = re.sub(r"\s*_\s*", " · ", read(record, "FOOD_NM"))
            basis = re.fullmatch(r"(\d+(?:\.\d+)?)\s*(g|ml)", read(record, "NUT_CON_SRTR_QUA"), re.I)
            values = tuple(number(read(record, key)) for key in ("ENERC", "PROT", "CHOCDF", "FATCE"))
            if not code or not name or not basis or not any(value is not None for value in values):
                continue
            amount = float(basis[1])
            if amount <= 0:
                continue
            unit = "g" if basis[2].lower() == "g" else "mL"
            brand = read(record, "REST_NM")
            if brand in ("해당없음", "해당 없음", "-", "null"):
                brand = ""
            provider = read(record, "SRC_NM")
            if provider not in SOURCE:
                continue
            representative = read(record, "FOOD_LV4_NM")
            search_name = normalized(name)
            aliases = []
            if search_name.startswith("닭고기가슴"):
                aliases.append("닭가슴살")
            if search_name.startswith("달걀"):
                aliases.append("계란")
                if "삶은" in name:
                    aliases += ["삶은 달걀", "삶은 계란"]
            if search_name.startswith("멥쌀밥"):
                aliases += ["흰쌀밥", "백미밥", "공깃밥", "공기밥"]
            search_text = " ".join(normalized(field) for field in (name, brand, representative, *aliases) if field)
            visible = (name, brand, amount, unit, *values, SOURCE[provider])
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
              source TEXT NOT NULL, search_name TEXT NOT NULL, search_text TEXT NOT NULL
            ) WITHOUT ROWID""")
            db.executemany("INSERT INTO catalog_foods VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", entries(options.exports))
            count = db.execute("SELECT COUNT(*) FROM catalog_foods").fetchone()[0]
            if count == 0:
                raise ValueError("No usable foods in the input")
        temporary.replace(options.output)
        print(f"{count:,} catalog foods")
    finally:
        temporary.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
