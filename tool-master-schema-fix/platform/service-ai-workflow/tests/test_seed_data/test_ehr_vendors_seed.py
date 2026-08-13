"""Tests for EHR vendor seed data used by workflow routing."""
# ruff: noqa: D103

import json
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]


def _seed_ids(path: Path) -> set[str]:
    payload = json.loads(path.read_text())
    return {doc["id"] for doc in payload["docs"]}


def test_ehr_vendor_seed_data_contains_nextgen_athena_and_paragon():
    service_seed = (
        REPO_ROOT / "service-ai-data/app/resources/seed_data/ehr_vendors.json"
    )
    postgres_seed = (
        REPO_ROOT / "library-schemas-common/db/postgres/seed_data/ehr_vendors.json"
    )

    assert {"nextgen", "athena", "paragon"}.issubset(_seed_ids(service_seed))
    assert {"nextgen", "athena", "paragon"}.issubset(_seed_ids(postgres_seed))
