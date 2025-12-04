#!/usr/bin/env python
"""Aggregate ZTF raw alert records into lightweight feature tables."""

from __future__ import annotations

import argparse
import json
import logging
from collections import defaultdict
from pathlib import Path

import pandas as pd

# Ensure src/ is importable when executed as a script
import sys

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.data_ingestion.schemas import ZTFRecord  # noqa: E402

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("build_ztf_features")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build feature table from ZTF raw records")
    parser.add_argument("input_dir", type=Path, help="Directory containing record_*.json files")
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path("data/processed/ztf"),
        help="Directory where aggregated features will be stored",
    )
    parser.add_argument(
        "--output-name",
        default="features.parquet",
        help="Filename for the aggregated feature table",
    )
    return parser.parse_args()


def read_records(input_dir: Path) -> list[dict[str, object]]:
    records: list[dict[str, object]] = []
    paths = sorted(input_dir.glob("record_*.json"))
    if not paths:
        logger.warning("No record_*.json files found under %s", input_dir)
        return records
    for path in paths:
        raw = json.loads(path.read_text())
        model = ZTFRecord.model_validate(raw)
        records.append(model.model_dump())
    logger.info("Loaded %d ZTF records", len(records))
    return records


def build_features(records: list[dict[str, object]]) -> pd.DataFrame:
    if not records:
        return pd.DataFrame(
            columns=[
                "object_id",
                "detections",
                "mean_mag",
                "std_mag",
                "min_mag",
                "max_mag",
                "filters",
            ]
        )
    df = pd.DataFrame(records)
    # Image API data has mag_psf as None, so we don't dropna anymore
    # df.dropna(subset=["mag_psf"], inplace=True)
    
    if df.empty:
        return pd.DataFrame(
            columns=[
                "object_id",
                "detections",
                "mean_mag",
                "std_mag",
                "min_mag",
                "max_mag",
                "filters",
            ]
        )
    filters_joined = (
        df.groupby("object_id")["filter"].apply(lambda vals: ",".join(sorted(set(vals)))).rename("filters")
    )
    agg = df.groupby("object_id")
    
    # Calculate stats only if mag_psf is available (numeric)
    # If mag_psf is all None, these will be NaN, which is fine
    stats = pd.DataFrame(
        {
            "detections": agg.size(),
            "mean_mag": agg["mag_psf"].mean(),
            "std_mag": agg["mag_psf"].std().fillna(0.0),
            "min_mag": agg["mag_psf"].min(),
            "max_mag": agg["mag_psf"].max(),
        }
    )
    stats = stats.join(filters_joined, how="left")
    stats.reset_index(inplace=True)
    stats.sort_values("object_id", inplace=True)
    return stats


def main() -> None:
    args = parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    records = read_records(args.input_dir)
    features = build_features(records)
    output_path = args.output_dir / args.output_name
    features.to_parquet(output_path, index=False)
    logger.info("Wrote %d feature rows to %s", len(features), output_path)


if __name__ == "__main__":
    main()
