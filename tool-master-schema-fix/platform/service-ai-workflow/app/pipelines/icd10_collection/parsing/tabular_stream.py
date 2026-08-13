"""Streaming XML reader for ICD-10 tabular releases."""

import re
import xml.etree.ElementTree as ET
from collections.abc import Iterator
from pathlib import Path

from app.pipelines.icd10_collection.models import (
    ICD10Code,
    ParsedBatch,
    SevenCharacterDefinition,
    SevenCharacterExtensionDefinition,
)
from app.pipelines.icd10_collection.parsing.notes import (
    build_note_id,
    iter_notes_for_element,
    normalize_code,
)

CHAPTER_RANGE_PATTERN = re.compile(
    r"\(([A-Z][0-9][0-9A-Z.\-]*-?[A-Z][0-9][0-9A-Z.\-]*)\)"
)


def _extract_chapter_range(description: str) -> str:
    match = CHAPTER_RANGE_PATTERN.search(description)
    return match.group(1) if match else ""


def _effective_start_for_fiscal_year(fiscal_year: str) -> str:
    return f"{int(fiscal_year) - 1}-10-01"


class TabularStreamReader:
    """Stream ICD-10 tabular XML into bounded batches."""

    def __init__(self, *, code_batch_size: int, note_batch_size: int) -> None:
        """Initialize per-batch thresholds for parsed codes and notes."""
        self.code_batch_size = code_batch_size
        self.note_batch_size = note_batch_size

    def iter_batches(
        self,
        *,
        xml_path: str | Path,
        fiscal_year: str,
    ) -> Iterator[ParsedBatch]:
        """Yield bounded batches of codes and notes from the XML document."""
        xml_file = Path(xml_path)
        chapter_name = ""
        chapter_range = ""
        section_id = ""
        diag_stack: list[str] = []
        element_stack: list[ET.Element] = []
        codes: list[ICD10Code] = []
        notes = []
        seven_character_definitions: list[SevenCharacterDefinition] = []

        context = ET.iterparse(
            str(xml_file),
            events=("start", "end"),
        )

        for event, element in context:
            tag = element.tag

            if event == "start":
                element_stack.append(element)
                if tag == "chapter":
                    chapter_name = ""
                    chapter_range = ""
                elif tag == "section":
                    section_id = element.attrib.get("id", "")
                elif tag == "diag":
                    diag_stack.append("")
                continue

            if tag == "name":
                parent = element_stack[-2] if len(element_stack) >= 2 else None
                if parent is not None:
                    parent_tag = parent.tag
                    text_value = (element.text or "").strip()
                    if parent_tag == "chapter":
                        chapter_name = text_value
                    elif parent_tag == "diag" and diag_stack:
                        diag_stack[-1] = text_value
            elif tag == "desc":
                parent = element_stack[-2] if len(element_stack) >= 2 else None
                if parent is not None and parent.tag == "chapter":
                    chapter_range = _extract_chapter_range((element.text or "").strip())
            elif tag == "diag":
                code = (element.findtext("name") or "").strip()
                description = " ".join((element.findtext("desc") or "").split())
                child_diag_count = len(element.findall("./diag"))
                parent_code = diag_stack[-2] if len(diag_stack) > 1 else None
                normalized_code = normalize_code(code) or ""

                codes.append(
                    ICD10Code(
                        code=code,
                        code_normalized=normalized_code,
                        short_desc=description[:100],
                        long_desc=description,
                        chapter=chapter_name,
                        chapter_range=chapter_range,
                        category3=normalized_code[:3],
                        parent_code=parent_code,
                        is_billable=child_diag_count == 0,
                        is_header=child_diag_count > 0,
                        fiscal_year=fiscal_year,
                        effective_start=_effective_start_for_fiscal_year(fiscal_year),
                        effective_end=None,
                    )
                )
                notes.extend(
                    iter_notes_for_element(
                        element=element,
                        fiscal_year=fiscal_year,
                        anchor_code=code,
                        applies_to=code,
                    )
                )
                seven_character_definition = self._extract_seven_character_definition(
                    element=element,
                    anchor_code=code,
                    fiscal_year=fiscal_year,
                )
                if seven_character_definition is not None:
                    seven_character_definitions.append(seven_character_definition)
                diag_stack.pop()
            elif tag == "section":
                if section_id:
                    notes.extend(
                        iter_notes_for_element(
                            element=element,
                            fiscal_year=fiscal_year,
                            anchor_code=section_id,
                            applies_to=section_id,
                        )
                    )
                section_id = ""
            elif tag == "chapter":
                if chapter_name:
                    notes.extend(
                        iter_notes_for_element(
                            element=element,
                            fiscal_year=fiscal_year,
                            anchor_code=chapter_name,
                            applies_to=chapter_name,
                        )
                    )

            if (
                len(codes) >= self.code_batch_size
                or len(notes) >= self.note_batch_size
                or len(seven_character_definitions) >= self.note_batch_size
            ):
                yield ParsedBatch(
                    codes=codes,
                    notes=notes,
                    seven_character_definitions=seven_character_definitions,
                )
                codes = []
                notes = []
                seven_character_definitions = []

            if event == "end":
                if element_stack:
                    element_stack.pop()
                if tag in {"diag", "section", "chapter"}:
                    element.clear()

        if codes or notes or seven_character_definitions:
            yield ParsedBatch(
                codes=codes,
                notes=notes,
                seven_character_definitions=seven_character_definitions,
            )

    def _extract_seven_character_definition(
        self,
        *,
        element: ET.Element,
        anchor_code: str,
        fiscal_year: str,
    ) -> SevenCharacterDefinition | None:
        """Extract a structured 7th-character definition from a diag node."""
        definition_element = element.find("./sevenChrDef")
        if definition_element is None:
            return None

        extension_definitions = [
            SevenCharacterExtensionDefinition(
                char=extension.attrib.get("char", "").strip(),
                description=" ".join("".join(extension.itertext()).split()) or None,
            )
            for extension in definition_element.findall("./extension")
            if extension.attrib.get("char", "").strip()
        ]
        allowed_7th_characters = [
            extension.char for extension in extension_definitions if extension.char
        ]
        note_text = " ".join(
            " ".join((note.text or "").split())
            for note in element.findall("./sevenChrNote/note")
            if " ".join((note.text or "").split())
        )
        note_text = " ".join(note_text.split()) or None
        note_id = None
        if note_text:
            note_id = build_note_id(
                fiscal_year=fiscal_year,
                anchor_code=anchor_code,
                note_type="sevenChrNote",
                note_text=note_text,
            )

        return SevenCharacterDefinition(
            anchor_code=anchor_code,
            anchor_code_normalized=normalize_code(anchor_code) or anchor_code,
            fiscal_year=fiscal_year,
            note_id=note_id,
            note_text=note_text,
            allowed_7th_characters=allowed_7th_characters,
            extension_definitions=extension_definitions,
        )
