#!/usr/bin/env python3
"""
stedi_to_payers.py
------------------
Converts a Stedi payer CSV export to a JSON document conforming to the
TruePay Payer schema (service-ai-data/app/resources/seed_data/truepay_payers.json).

Usage:
    python stedi_to_payers.py <input_csv> [output_json]

Examples:
    python stedi_to_payers.py stedi-payers-2026-02-13.csv
    python stedi_to_payers.py stedi-payers-2026-02-13.csv payers.json

Arguments:
    input_csv       Path to the Stedi payer CSV export file.
    output_json     (Optional) Path to write the output JSON file.
                    Defaults to "payers.json" in the current directory.

Output Schema:
    {
      "docs": [
        {
          "id": "<uuid>",
          "external_payer_id": "<PrimaryPayerId>",
          "payer_id_aliases": ["<alias1>", "<alias2>", ...],
          "payer_name": "<normalized display name>",
          "payer_name_aliases": ["<name1>", "<name2>", ...],
          "operating_states": ["TX", "FL", ...],
          "website_url": "<url> | null",
          "coverage_types": ["medical", "dental", ...]
        },
        ...
      ]
    }

Dependencies:
    - Python 3.7+ (uses uuid, csv, json from stdlib — no pip installs needed)
"""

import csv
import json
import sys
import uuid
from pathlib import Path


# Valid coverage types permitted by the schema enum.
VALID_COVERAGE_TYPES: set[str] = {"medical", "dental", "vision", "pharmacy"}

# Valid US state abbreviations (+ DC and territories).
VALID_STATE_CODES: set[str] = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA",
    "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA",
    "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY",
    "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX",
    "UT", "VT", "VA", "WA", "WV", "WI", "WY",
    "PR", "VI", "GU", "AS", "MP",  # Territories
}


# ---------------------------------------------------------------------------
# Helper functions
# ---------------------------------------------------------------------------

def parse_pipe_list(value: str) -> list[str]:
    """
    Split a pipe-delimited string into a cleaned list, discarding blanks.

    Args:
        value: A pipe-delimited string such as "foo|bar|baz".

    Returns:
        A list of non-empty stripped strings.
    """
    if not value:
        return []
    return [item.strip() for item in value.split("|") if item.strip()]


def parse_coverage_types(value: str) -> list[str]:
    """
    Parse and validate coverage types against the schema enum.

    Args:
        value: Pipe-delimited coverage type string (e.g. "medical|dental").

    Returns:
        A list containing only values present in VALID_COVERAGE_TYPES.
    """
    return [t for t in parse_pipe_list(value) if t in VALID_COVERAGE_TYPES]


def parse_operating_states(value: str) -> list[str]:
    """
    Parse operating states, keeping only valid 2-letter US state codes.

    "NATIONAL" is intentionally excluded because it is not a 2-letter state
    code and would fail schema validation (pattern: ^[A-Z]{2}$).

    Args:
        value: Pipe-delimited state string (e.g. "TX|FL|NY").

    Returns:
        A list of uppercase 2-letter state codes.
    """
    return [s for s in parse_pipe_list(value) if s in VALID_STATE_CODES]


def convert_row(row: dict) -> dict:
    """
    Convert a single Stedi CSV row into a TruePay Payer schema object.

    Args:
        row: A dictionary representing one row from the Stedi CSV.

    Returns:
        A payer dict conforming to the TruePay Payer schema.
    """
    # Use PrimaryPayerId as the canonical external_payer_id; fall back to
    # StediId if PrimaryPayerId is absent.
    external_id = (row.get("PrimaryPayerId") or row.get("StediId", "")).strip()

    # Normalise the display name.
    payer_name = (row.get("DisplayName") or "").strip()

    # --- payer_id_aliases --------------------------------------------------
    # Stedi "Aliases" contains alternative IDs for the same payer.
    # Remove the external_id itself if it appears in the list.
    all_aliases = parse_pipe_list(row.get("Aliases", ""))
    payer_id_aliases = [a for a in all_aliases if a != external_id]

    # --- payer_name_aliases ------------------------------------------------
    # Stedi "Names" contains alternative display names / plan names.
    name_aliases: list[str] = []
    for n in parse_pipe_list(row.get("Names", "")):
        if n not in name_aliases:
            name_aliases.append(n)

    return {
        "id":                 str(uuid.uuid5(uuid.NIL, payer_name + external_id)),
        "external_payer_id":  external_id,
        "payer_id_aliases":   payer_id_aliases,
        "payer_name":         payer_name,
        "payer_name_aliases": name_aliases,
        "operating_states":   parse_operating_states(row.get("OperatingStates", "")),
        "website_url":        row.get("WebsiteUrl", "").strip() or None,
        "coverage_types":     parse_coverage_types(row.get("CoverageTypes", "")),
    }


# ---------------------------------------------------------------------------
# Main conversion routine
# ---------------------------------------------------------------------------

def convert(input_path: str, output_path: str) -> None:
    """
    Read the Stedi CSV and write a TruePay-compatible payers JSON file.

    Args:
        input_path:  Path to the Stedi payer CSV export.
        output_path: Destination path for the output JSON file.
    """
    input_file = Path(input_path)
    output_file = Path(output_path)

    if not input_file.exists():
        print(f"[ERROR] Input file not found: {input_file}")
        sys.exit(1)

    print(f"[INFO] Reading: {input_file}")

    payers: list[dict] = []
    skipped = 0

    with input_file.open(newline="", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        for i, row in enumerate(reader, start=2):  # start=2: row 1 is header
            # Skip rows that have no usable identifier.
            external_id = (
                row.get("PrimaryPayerId") or row.get("StediId") or ""
            ).strip()
            if not external_id:
                print(f"[WARN]  Row {i}: skipped — no PrimaryPayerId or StediId")
                skipped += 1
                continue

            payers.append(convert_row(row))

    output = {"docs": payers}

    print(f"[INFO] Writing: {output_file}")
    output_file.parent.mkdir(parents=True, exist_ok=True)
    with output_file.open("w", encoding="utf-8") as fh:
        json.dump(output, fh, indent=2, ensure_ascii=False)

    # Summary stats
    total            = len(payers)
    with_aliases     = sum(1 for p in payers if p["payer_id_aliases"])
    with_name_alias  = sum(1 for p in payers if p["payer_name_aliases"])
    with_website     = sum(1 for p in payers if p["website_url"])
    with_states      = sum(1 for p in payers if p["operating_states"])
    with_coverage    = sum(1 for p in payers if p["coverage_types"])

    print()
    print("=" * 60)
    print("CONVERSION COMPLETE")
    print("=" * 60)
    print(f"  Total payers written : {total:,}")
    if skipped:
        print(f"  Rows skipped         : {skipped}")
    print(f"  With ID aliases      : {with_aliases:,} ({100*with_aliases/total:.1f}%)")
    print(f"  With name aliases    : {with_name_alias:,} ({100*with_name_alias/total:.1f}%)")
    print(f"  With website URL     : {with_website:,} ({100*with_website/total:.1f}%)")
    print(f"  With operating states: {with_states:,} ({100*with_states/total:.1f}%)")
    print(f"  With coverage types  : {with_coverage:,} ({100*with_coverage/total:.1f}%)")
    print(f"\n  Output: {output_file.resolve()}")
    print("=" * 60)


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

def main() -> None:
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)

    input_path  = sys.argv[1]
    output_path = sys.argv[2] if len(sys.argv) > 2 else "../../../service-ai-data/app/resources/seed_data/truepay_payers.json"

    convert(input_path, output_path)


if __name__ == "__main__":
    main()