"""Canonical EHR vendor identifiers used by workflow routing."""

from __future__ import annotations

SUPPORTED_EHR_VENDORS = frozenset({"nextgen", "athena"})

_EHR_VENDOR_ALIASES = {
    "nextgen": "nextgen",
    "next gen": "nextgen",
    "next-gen": "nextgen",
    "next_gen": "nextgen",
    "athena": "athena",
    "athenahealth": "athena",
    "athena-health": "athena",
    "athena_health": "athena",
    "athena health": "athena",
}


def canonicalize_ehr_vendor_id(ehr_vendor_id: str) -> str:
    """Return the canonical workflow EHR vendor id for a raw vendor value."""
    normalized = ehr_vendor_id.strip().lower()
    return _EHR_VENDOR_ALIASES.get(normalized, normalized)
