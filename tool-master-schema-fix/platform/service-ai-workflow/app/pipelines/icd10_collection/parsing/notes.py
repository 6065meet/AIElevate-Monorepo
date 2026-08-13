"""Helpers for extracting ICD-10 instructional notes."""

import hashlib
import re
import xml.etree.ElementTree as ET

from app.pipelines.icd10_collection.models import ICD10Note, NoteTarget

NOTE_TYPES = (
    "includes",
    "excludes1",
    "excludes2",
    "codeFirst",
    "codeAlso",
    "useAdditionalCode",
    "sevenChrNote",
)

CODE_OR_RANGE_PATTERN = re.compile(
    r"\(([A-Z][0-9][0-9A-Z.]*(?:-[A-Z][0-9][0-9A-Z.]*)?)\)"
)


def normalize_code(value: str | None) -> str | None:
    """Normalize an ICD-10 code for exact matching."""
    if not value:
        return None
    normalized = value.strip().upper().replace(".", "")
    return normalized or None


def build_note_id(
    *,
    fiscal_year: str,
    anchor_code: str,
    note_type: str,
    note_text: str,
) -> str:
    """Build a stable note identifier."""
    digest = hashlib.md5(
        f"{fiscal_year}|{anchor_code}|{note_type}|{note_text}".encode()
    )
    return digest.hexdigest()


def extract_note_targets(note_text: str) -> list[NoteTarget]:
    """Extract exact codes and ranges from note text."""
    targets: list[NoteTarget] = []
    for match in CODE_OR_RANGE_PATTERN.finditer(note_text):
        candidate = match.group(1).strip()
        if "-" in candidate:
            range_start, range_end = candidate.split("-", 1)
            range_start = range_start.strip()
            range_end = range_end.strip()
            if range_start and range_end:
                targets.append(
                    NoteTarget(
                        range_start=range_start,
                        range_start_normalized=normalize_code(range_start),
                        range_end=range_end,
                        range_end_normalized=normalize_code(range_end),
                    )
                )
                continue
        targets.append(
            NoteTarget(
                code=candidate,
                code_normalized=normalize_code(candidate),
            )
        )
    return targets


def iter_notes_for_element(
    *,
    element: ET.Element,
    fiscal_year: str,
    anchor_code: str,
    applies_to: str,
) -> list[ICD10Note]:
    """Extract instructional notes attached directly to an element."""
    extracted: list[ICD10Note] = []
    normalized_anchor = normalize_code(anchor_code) or anchor_code.strip().upper()

    for note_type in NOTE_TYPES:
        for note_container in element.findall(note_type):
            for note_element in note_container.findall(".//note"):
                note_text = " ".join(part.strip() for part in note_element.itertext())
                note_text = " ".join(note_text.split())
                if not note_text:
                    continue

                extracted.append(
                    ICD10Note(
                        note_id=build_note_id(
                            fiscal_year=fiscal_year,
                            anchor_code=anchor_code,
                            note_type=note_type,
                            note_text=note_text,
                        ),
                        note_type=note_type,
                        anchor_code=anchor_code,
                        anchor_code_normalized=normalized_anchor,
                        applies_to=applies_to,
                        targets=extract_note_targets(note_text),
                        note_text=note_text,
                        fiscal_year=fiscal_year,
                    )
                )

    return extracted
