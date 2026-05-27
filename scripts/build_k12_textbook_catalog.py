#!/usr/bin/env python3
"""Build K12 textbook catalog data for the teacher assistant.

This script treats Excel files under knowledge/catalog/k12_textbooks/source as
the editable source of truth, generates normalized JSON/CSV outputs under
knowledge/catalog/k12_textbooks/processed, and syncs the frontend-bundled JSON
snapshot used by the current MVP.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import shutil
from collections import Counter
from pathlib import Path
from typing import Any

try:
    from openpyxl import load_workbook
except ImportError as exc:
    raise SystemExit(
        "Missing Python package: openpyxl. Install it in the active Python "
        "environment before running `make teacher-catalog`."
    ) from exc


SCHEMA_VERSION = "0.1.0"
ROOT = Path(__file__).resolve().parents[1]
CATALOG_ROOT = ROOT / "knowledge/catalog/k12_textbooks"
SOURCE_DIR = CATALOG_ROOT / "source"
PROCESSED_DIR = CATALOG_ROOT / "processed"
BY_TEXTBOOK_DIR = PROCESSED_DIR / "by_textbook"
FRONTEND_CATALOG_DATA_DIR = ROOT / "frontend/src/core/catalog/data"

BASE_SOURCE_FILE = "K12教材基础明细表_最终版.xlsx"
BASE_SOURCE_SHEET = "教材基础明细"
CHAPTER_SOURCE_FILE = "K12教材章节明细表_更新版.xlsx"
CHAPTER_SOURCE_SHEET = "教材章节明细"

CATALOG_FIELDS = [
    "textbook_id",
    "stage",
    "grade",
    "subject",
    "textbook_version",
    "textbook_name",
    "publisher",
    "volume_label",
    "source_row",
    "source_file",
]

CHAPTER_FIELDS = [
    "chapter_id",
    "textbook_id",
    "chapter_order",
    "chapter_title",
    "source_row",
    "source_file",
    "stage",
    "grade",
    "subject",
    "textbook_version",
    "textbook_name",
    "publisher",
    "source_stage",
    "source_grade",
    "source_textbook_version",
    "source_textbook_name",
    "normalized_source_textbook_name",
    "match_status",
    "match_confidence",
]

VERSION_ALIASES = [
    {
        "subject": "语文",
        "source_textbook_version": "人教版",
        "canonical_textbook_version": "统编版",
        "applies_to": "K12 语文学科教材目录",
        "note": "语文学科现行口径中，人教版语文教材按统编版处理；原始来源字段仍保留用于追溯。",
    }
]


def clean_cell(value: Any) -> str:
    if value is None:
        return ""
    return str(value).strip()


def stable_id(prefix: str, parts: list[str]) -> str:
    digest = hashlib.sha1("|".join(parts).encode("utf-8")).hexdigest()[:12]
    return f"{prefix}_{digest}"


def read_sheet_rows(path: Path, sheet_name: str) -> list[dict[str, Any]]:
    workbook = load_workbook(path, read_only=True, data_only=True)
    worksheet = workbook[sheet_name]
    rows = worksheet.iter_rows(values_only=True)
    headers = [clean_cell(value) for value in next(rows)]
    records: list[dict[str, Any]] = []
    for offset, values in enumerate(rows, start=2):
        record = {header: clean_cell(value) for header, value in zip(headers, values)}
        if any(record.values()):
            record["_source_row"] = offset
            records.append(record)
    return records


def volume_label(textbook_name: str) -> str:
    for pattern in [
        r"必修\s*第[一二三四五六七八九十]+册",
        r"选择性必修\s*第[一二三四五六七八九十]+册",
        r"必修[一二三四五六七八九十\d]*",
        r"上册",
        r"下册",
        r"全一册",
    ]:
        match = re.search(pattern, textbook_name)
        if match:
            return re.sub(r"\s+", " ", match.group(0)).strip()
    return ""


def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def write_csv(path: Path, rows: list[dict[str, Any]], fieldnames: list[str]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)


def catalog_metadata(records: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "schema_version": SCHEMA_VERSION,
        "dataset_name": "K12 教材基础目录",
        "source_file": f"source/{BASE_SOURCE_FILE}",
        "source_sheet": BASE_SOURCE_SHEET,
        "row_count": len(records),
        "fields": CATALOG_FIELDS,
        "notes": [
            "本数据集是教材基础目录，不包含章节目录和电子教材正文。",
            "textbook_id 由学段、年级、学科、教材版本、教材名称、出版社生成，作为后续章节和教材正文的关联键。",
        ],
        "counts": {
            "stage": dict(Counter(record["stage"] for record in records)),
            "subject": dict(Counter(record["subject"] for record in records)),
            "textbook_version": dict(
                Counter(record["textbook_version"] for record in records)
            ),
            "publisher": dict(Counter(record["publisher"] for record in records)),
        },
    }


def build_catalog_records() -> list[dict[str, Any]]:
    source_file = SOURCE_DIR / BASE_SOURCE_FILE
    rows = read_sheet_rows(source_file, BASE_SOURCE_SHEET)
    records = []
    for row in rows:
        record = {
            "stage": row["学段"],
            "grade": row["年级"],
            "subject": row["学科"],
            "textbook_version": row["教材版本"],
            "textbook_name": row["教材名称"],
            "publisher": row["出版社"],
        }
        record["textbook_id"] = stable_id(
            "tb",
            [
                record["stage"],
                record["grade"],
                record["subject"],
                record["textbook_version"],
                record["textbook_name"],
                record["publisher"],
            ],
        )
        record["volume_label"] = volume_label(record["textbook_name"])
        record["source_row"] = row["_source_row"]
        record["source_file"] = f"source/{BASE_SOURCE_FILE}"
        records.append({field: record[field] for field in CATALOG_FIELDS})
    return records


def build_hierarchy(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    hierarchy: list[dict[str, Any]] = []
    stage_map: dict[str, dict[str, Any]] = {}

    for record in records:
        stage_node = stage_map.get(record["stage"])
        if not stage_node:
            stage_node = {"stage": record["stage"], "grades": []}
            stage_node["_grades"] = {}
            stage_map[record["stage"]] = stage_node
            hierarchy.append(stage_node)

        grade_map = stage_node["_grades"]
        grade_node = grade_map.get(record["grade"])
        if not grade_node:
            grade_node = {"grade": record["grade"], "subjects": [], "_subjects": {}}
            grade_map[record["grade"]] = grade_node
            stage_node["grades"].append(grade_node)

        subject_map = grade_node["_subjects"]
        subject_node = subject_map.get(record["subject"])
        if not subject_node:
            subject_node = {
                "subject": record["subject"],
                "versions": [],
                "_versions": {},
            }
            subject_map[record["subject"]] = subject_node
            grade_node["subjects"].append(subject_node)

        version_map = subject_node["_versions"]
        version_node = version_map.get(record["textbook_version"])
        if not version_node:
            version_node = {
                "textbook_version": record["textbook_version"],
                "textbooks": [],
            }
            version_map[record["textbook_version"]] = version_node
            subject_node["versions"].append(version_node)

        version_node["textbooks"].append(
            {
                "textbook_id": record["textbook_id"],
                "textbook_name": record["textbook_name"],
                "publisher": record["publisher"],
                "volume_label": record["volume_label"],
            }
        )

    def strip_private_keys(node: Any) -> Any:
        if isinstance(node, list):
            return [strip_private_keys(item) for item in node]
        if isinstance(node, dict):
            return {
                key: strip_private_keys(value)
                for key, value in node.items()
                if not key.startswith("_")
            }
        return node

    return strip_private_keys(hierarchy)


def normalize_textbook_name(source_name: str) -> str:
    normalized = source_name
    normalized = re.sub(r"^(义务教育|普通高中)?教科书[·:：]?", "", normalized)
    normalized = re.sub(r"^义务教育课程标准实验教科书[·:：]?", "", normalized)
    normalized = normalized.replace("·", " ")
    normalized = re.sub(r"\s+", " ", normalized).strip()
    return normalized


def build_catalog_lookup(records: list[dict[str, Any]]) -> dict[tuple[str, str, str, str], dict[str, Any]]:
    return {
        (
            record["stage"],
            record["grade"],
            record["textbook_version"],
            record["textbook_name"],
        ): record
        for record in records
    }


def alias_for(source_version: str, catalog_record: dict[str, Any]) -> dict[str, str] | None:
    for alias in VERSION_ALIASES:
        if (
            alias["source_textbook_version"] == source_version
            and alias["canonical_textbook_version"] == catalog_record["textbook_version"]
            and alias["subject"] == catalog_record["subject"]
        ):
            return alias
    return None


def match_chapter_textbook(
    row: dict[str, Any],
    normalized_name: str,
    lookup: dict[tuple[str, str, str, str], dict[str, Any]],
    catalog_records: list[dict[str, Any]],
) -> tuple[dict[str, Any] | None, str, str]:
    key = (row["学段"], row["年级"], row["教材版本"], normalized_name)
    exact = lookup.get(key)
    if exact:
        return exact, "exact", "high"

    candidates = [
        record
        for record in catalog_records
        if record["stage"] == row["学段"]
        and record["grade"] == row["年级"]
        and record["textbook_name"] == normalized_name
        and alias_for(row["教材版本"], record)
    ]
    if len(candidates) == 1:
        return candidates[0], "version_alias", "high"

    loose_candidates = [
        record
        for record in catalog_records
        if record["stage"] == row["学段"]
        and record["grade"] == row["年级"]
        and record["textbook_name"] == normalized_name
    ]
    if len(loose_candidates) == 1:
        return loose_candidates[0], "loose_version", "medium"

    return None, "unmatched", "none"


def safe_filename_part(value: str) -> str:
    value = re.sub(r"\s+", "_", value.strip())
    value = re.sub(r"[\\/：:*?\"<>|]+", "_", value)
    return value


def textbook_chapter_filename(entry: dict[str, Any]) -> str:
    parts = [
        entry["textbook_id"],
        entry["stage"],
        entry["grade"],
        entry["subject"],
        entry["textbook_version"],
        entry["textbook_name"],
    ]
    return "__".join(safe_filename_part(part) for part in parts) + ".json"


def build_chapters(
    catalog_records: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], dict[str, Any]]:
    source_file = SOURCE_DIR / CHAPTER_SOURCE_FILE
    rows = read_sheet_rows(source_file, CHAPTER_SOURCE_SHEET)
    lookup = build_catalog_lookup(catalog_records)
    chapters: list[dict[str, Any]] = []
    per_textbook: dict[str, dict[str, Any]] = {}
    unmatched: dict[tuple[str, str, str, str], dict[str, Any]] = {}
    order_by_textbook: Counter[str] = Counter()

    for row in rows:
        normalized_name = normalize_textbook_name(row["教材名称"])
        catalog_record, match_status, match_confidence = match_chapter_textbook(
            row, normalized_name, lookup, catalog_records
        )
        if not catalog_record:
            unmatched_key = (row["学段"], row["年级"], row["教材版本"], normalized_name)
            unmatched[unmatched_key] = {
                "source_stage": row["学段"],
                "source_grade": row["年级"],
                "source_textbook_version": row["教材版本"],
                "source_textbook_name": row["教材名称"],
                "normalized_source_textbook_name": normalized_name,
                "source_rows": unmatched.get(unmatched_key, {}).get("source_rows", [])
                + [row["_source_row"]],
            }
            continue

        textbook_id = catalog_record["textbook_id"]
        order_by_textbook[textbook_id] += 1
        chapter_order = order_by_textbook[textbook_id]
        chapter_title = row["章节目录"]
        chapter = {
            "chapter_id": stable_id(
                "ch", [textbook_id, str(chapter_order), chapter_title]
            ),
            "textbook_id": textbook_id,
            "chapter_order": chapter_order,
            "chapter_title": chapter_title,
            "source_row": row["_source_row"],
            "source_file": f"source/{CHAPTER_SOURCE_FILE}",
            "stage": catalog_record["stage"],
            "grade": catalog_record["grade"],
            "subject": catalog_record["subject"],
            "textbook_version": catalog_record["textbook_version"],
            "textbook_name": catalog_record["textbook_name"],
            "publisher": catalog_record["publisher"],
            "source_stage": row["学段"],
            "source_grade": row["年级"],
            "source_textbook_version": row["教材版本"],
            "source_textbook_name": row["教材名称"],
            "normalized_source_textbook_name": normalized_name,
            "match_status": match_status,
            "match_confidence": match_confidence,
        }
        chapters.append({field: chapter[field] for field in CHAPTER_FIELDS})

        if textbook_id not in per_textbook:
            per_textbook[textbook_id] = {
                "textbook_id": textbook_id,
                "stage": catalog_record["stage"],
                "grade": catalog_record["grade"],
                "subject": catalog_record["subject"],
                "textbook_version": catalog_record["textbook_version"],
                "textbook_name": catalog_record["textbook_name"],
                "publisher": catalog_record["publisher"],
                "source_textbook_version": row["教材版本"],
                "source_textbook_name": row["教材名称"],
                "normalized_source_textbook_name": normalized_name,
                "match_status": match_status,
                "match_confidence": match_confidence,
                "chapters": [],
            }
        per_textbook[textbook_id]["chapters"].append(chapter)

    index: list[dict[str, Any]] = []
    BY_TEXTBOOK_DIR.mkdir(parents=True, exist_ok=True)
    for old_file in BY_TEXTBOOK_DIR.glob("*.json"):
        old_file.unlink()

    for entry in per_textbook.values():
        filename = textbook_chapter_filename(entry)
        chapter_file = f"processed/by_textbook/{filename}"
        entry["chapter_file"] = chapter_file
        index_entry = {
            "textbook_id": entry["textbook_id"],
            "stage": entry["stage"],
            "grade": entry["grade"],
            "subject": entry["subject"],
            "textbook_version": entry["textbook_version"],
            "textbook_name": entry["textbook_name"],
            "publisher": entry["publisher"],
            "chapter_count": len(entry["chapters"]),
            "chapter_file": chapter_file,
            "source_textbook_version": entry["source_textbook_version"],
            "source_textbook_name": entry["source_textbook_name"],
            "match_status": entry["match_status"],
            "match_confidence": entry["match_confidence"],
        }
        index.append(index_entry)
        write_json(
            CATALOG_ROOT / chapter_file,
            {
                "metadata": {
                    "schema_version": SCHEMA_VERSION,
                    "dataset_name": "K12 教材章节目录",
                    **{
                        key: value
                        for key, value in index_entry.items()
                        if key != "chapter_file"
                    },
                    "normalized_source_textbook_name": entry[
                        "normalized_source_textbook_name"
                    ],
                    "source_file": f"source/{CHAPTER_SOURCE_FILE}",
                },
                "chapters": [
                    {
                        "chapter_id": chapter["chapter_id"],
                        "textbook_id": chapter["textbook_id"],
                        "chapter_order": chapter["chapter_order"],
                        "chapter_title": chapter["chapter_title"],
                        "source_row": chapter["source_row"],
                        "source_file": chapter["source_file"],
                    }
                    for chapter in entry["chapters"]
                ],
            },
        )

    match_status_counts = dict(Counter(entry["match_status"] for entry in index))
    quality_report = {
        "row_count": len(chapters),
        "textbook_count": len(index),
        "per_textbook_file_count": len(index),
        "match_status_counts": match_status_counts,
        "unmatched_textbooks": list(unmatched.values()),
        "needs_review_textbooks": [
            entry for entry in index if entry["match_confidence"] != "high"
        ],
        "accepted_alias_textbooks": [
            entry for entry in index if entry["match_status"] == "version_alias"
        ],
    }
    return chapters, index, quality_report


def build_summary(records: list[dict[str, Any]]) -> dict[str, int]:
    return {
        "row_count": len(records),
        "stage_count": len({record["stage"] for record in records}),
        "grade_count": len({record["grade"] for record in records}),
        "subject_count": len({record["subject"] for record in records}),
        "version_count": len({record["textbook_version"] for record in records}),
        "publisher_count": len({record["publisher"] for record in records}),
        "textbook_name_count": len({record["textbook_name"] for record in records}),
    }


def sync_frontend_catalog() -> None:
    FRONTEND_CATALOG_DATA_DIR.mkdir(parents=True, exist_ok=True)
    for filename in [
        "k12_textbook_catalog.json",
        "k12_textbook_chapter_index.json",
        "k12_textbook_chapters.json",
    ]:
        shutil.copy2(PROCESSED_DIR / filename, FRONTEND_CATALOG_DATA_DIR / filename)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--no-frontend-sync",
        action="store_true",
        help="Only rebuild knowledge/processed outputs; do not sync frontend JSON.",
    )
    args = parser.parse_args()

    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    catalog_records = build_catalog_records()
    metadata = catalog_metadata(catalog_records)

    write_json(
        PROCESSED_DIR / "k12_textbook_catalog.json",
        {"metadata": metadata, "records": catalog_records},
    )
    write_csv(PROCESSED_DIR / "k12_textbook_catalog.csv", catalog_records, CATALOG_FIELDS)
    write_json(
        PROCESSED_DIR / "k12_textbook_hierarchy.json",
        {"metadata": metadata, "hierarchy": build_hierarchy(catalog_records)},
    )
    write_json(
        PROCESSED_DIR / "version_aliases.json",
        {"schema_version": SCHEMA_VERSION, "aliases": VERSION_ALIASES},
    )

    chapters, chapter_index, quality_report = build_chapters(catalog_records)
    write_json(
        PROCESSED_DIR / "k12_textbook_chapters.json",
        {
            "metadata": {
                "schema_version": SCHEMA_VERSION,
                "dataset_name": "K12 教材章节目录",
                "source_file": f"source/{CHAPTER_SOURCE_FILE}",
                "source_sheet": CHAPTER_SOURCE_SHEET,
                "row_count": len(chapters),
                "fields": CHAPTER_FIELDS,
            },
            "records": chapters,
        },
    )
    write_csv(PROCESSED_DIR / "k12_textbook_chapters.csv", chapters, CHAPTER_FIELDS)
    write_json(
        PROCESSED_DIR / "k12_textbook_chapter_index.json",
        {
            "metadata": {
                "schema_version": SCHEMA_VERSION,
                "dataset_name": "K12 教材章节索引",
                "source_file": f"source/{CHAPTER_SOURCE_FILE}",
                "source_sheet": CHAPTER_SOURCE_SHEET,
                "textbook_count": len(chapter_index),
            },
            "textbooks": chapter_index,
        },
    )
    write_json(PROCESSED_DIR / "chapter_quality_report.json", quality_report)
    write_json(PROCESSED_DIR / "summary.json", build_summary(catalog_records))

    if quality_report["unmatched_textbooks"]:
        print(
            f"Found {len(quality_report['unmatched_textbooks'])} unmatched textbooks; "
            "see processed/chapter_quality_report.json"
        )
        return 1

    if not args.no_frontend_sync:
        sync_frontend_catalog()

    print(
        "Built K12 catalog: "
        f"{len(catalog_records)} textbooks, {len(chapters)} chapters, "
        f"{len(chapter_index)} chapter files."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
