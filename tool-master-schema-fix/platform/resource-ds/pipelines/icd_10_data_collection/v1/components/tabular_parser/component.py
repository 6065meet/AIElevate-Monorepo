import os
import logging
import hashlib
import re
from typing import Dict, List, Any, Optional
from haystack import component
from lxml import etree

from ...models import ICD10Code, ICD10Note, NoteTarget

logger = logging.getLogger(__name__)

# Regex for extracting ICD-10 codes/ranges from instructional text: (A00-A09) or (G47.63)
# Note: dash is intentionally excluded from the character class so it is only
# matched as the range separator, preventing greedy over-consumption that would
# produce multi-dash target strings (e.g. "A00-B99-C10") and break the split.
RE_CODE_OR_RANGE = re.compile(
    r"\(([A-Z][0-9][0-9A-Z.]*(?:-[A-Z][0-9][0-9A-Z.]*)?)\)"
)


@component
class TabularParserComponent:
    """Parses ICD-10 Tabular List XML artifacts into structured data."""

    @component.output_types(codes=List[ICD10Code], notes=List[ICD10Note], fy=str)
    def run(self, release_path: str, fy: str) -> Dict[str, Any]:
        """Parses the ICD-10-CM Tabular List XML file using recursive traversal.

        Args:
            release_path: The path where the FY release files are located.
            fy: The fiscal year to process.
        """
        if not os.path.isdir(release_path):
            raise FileNotFoundError(f"Release path does not exist or is not a directory: {release_path}")

        xml_file = self._find_tabular_xml(release_path)
        if not xml_file:
            raise FileNotFoundError(f"No tabular XML file found in {release_path}")

        logger.info(f"Parsing production tabular XML: {xml_file}")

        try:
            tree = etree.parse(xml_file)
            root = tree.getroot()
        except Exception as e:
            logger.error(f"Failed to parse XML file {xml_file}: {e}")
            raise RuntimeError(f"XML parse error for FY{fy}: {e}")

        codes: List[ICD10Code] = []
        notes: List[ICD10Note] = []

        # Start recursive traversal from chapters
        for chapter in root.xpath("//chapter"):
            chapter_name = chapter.findtext("name", "")
            chapter_desc = chapter.findtext("desc", "")
            chapter_range = self._extract_range(chapter_desc)

            # Extract notes at chapter level
            self._extract_notes_from_element(chapter, chapter_name, fy, notes)

            # Traversal into sections
            for section in chapter.xpath(".//section"):
                section_id = section.get("id", "")
                section.findtext("desc", "")

                # Extract notes at section level
                self._extract_notes_from_element(section, section_id, fy, notes)

                # Recursive traversal into diags (codes)
                for diag in section.xpath("./diag"):
                    self._parse_diag_recursive(
                        diag, None, fy, chapter_name, chapter_range, codes, notes
                    )

        logger.info(f"Successfully parsed {len(codes)} codes and {len(notes)} notes.")
        return {"codes": codes, "notes": notes, "fy": fy}

    def _parse_diag_recursive(
        self,
        element: etree._Element,
        parent_code: Optional[str],
        fy: str,
        chapter: str,
        chapter_range: str,
        codes: List[ICD10Code],
        notes: List[ICD10Note],
    ):
        """Recursive depth-first traversal of <diag> elements."""
        code = element.findtext("name", "")
        desc = element.findtext("desc", "")

        # Determine billability (if it's a leaf node)
        children = element.xpath("./diag")
        is_billable = len(children) == 0

        # Add to codes list
        codes.append(
            ICD10Code(
                code=code,
                short_desc=desc[:100],  # Standard short desc limit
                long_desc=desc,
                chapter=chapter,
                chapter_range=chapter_range,
                category3=code[:3],
                parent_code=parent_code,
                is_billable=is_billable,
                is_header=not is_billable,
                effective_fy=fy,
                effective_start=f"{int(fy)-1}-10-01",
            )
        )

        # Extract notes at this code level
        self._extract_notes_from_element(element, code, fy, notes)

        # Recurse into children
        for child in children:
            self._parse_diag_recursive(
                child, code, fy, chapter, chapter_range, codes, notes
            )

    def _extract_notes_from_element(
        self, element: etree._Element, anchor: str, fy: str, notes: List[ICD10Note]
    ):
        """Extracts instructional notes like includes, excludes1, excludes2, codeFirst,
        sevenChrNote, etc."""
        note_types = [
            "includes",
            "excludes1",
            "excludes2",
            "codeFirst",
            "codeAlso",
            "useAdditionalCode",
            "sevenChrNote",
        ]

        for nt in note_types:
            for note_elem in element.xpath(f"./{nt}"):
                for note_text_elem in note_elem.xpath(".//note"):
                    text = note_text_elem.text
                    if not text:
                        continue

                    # Create note ID (stable hash)
                    note_id = hashlib.md5(
                        f"{fy}{anchor}{nt}{text}".encode()
                    ).hexdigest()

                    # Parse targets from text using regex
                    targets = []
                    for match in RE_CODE_OR_RANGE.finditer(text):
                        target_str = match.group(1)
                        if "-" in target_str:
                            start, end = target_str.split("-", 1)
                            start, end = start.strip(), end.strip()
                            if start and end:
                                targets.append(
                                    NoteTarget(range_start=start, range_end=end)
                                )
                            elif start:
                                # trailing dash (e.g. "F10.-") — treat as single code
                                targets.append(NoteTarget(code=start))
                        else:
                            targets.append(NoteTarget(code=target_str.strip()))

                    notes.append(
                        ICD10Note(
                            note_id=note_id,
                            note_type=nt,
                            anchor_code=anchor,
                            applies_to=anchor,
                            targets=targets,
                            note_text=text,
                            effective_fy=fy,
                        )
                    )

    def _find_tabular_xml(self, release_path: str) -> Optional[str]:
        """Finds the tabular XML file in the release path."""
        for file in os.listdir(release_path):
            if file.endswith(".xml") and "tabular" in file.lower():
                return os.path.join(release_path, file)
        return None

    def _extract_range(self, desc: str) -> str:
        """Extracts the range (e.g., A00-B99) from the chapter description."""
        match = re.search(r"\(([A-Z][0-9][0-9A-Z\.-]*-?[A-Z][0-9][0-9A-Z\.-]*)\)", desc)
        return match.group(1) if match else ""

    @component.output_types(codes=List[ICD10Code], notes=List[ICD10Note], fy=str)
    async def run_async(self, release_path: str, fy: str) -> Dict[str, Any]:
        """Async version of run (delegates to synchronous parsing)."""
        return self.run(release_path=release_path, fy=fy)
