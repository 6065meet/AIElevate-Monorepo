import logging
import hashlib
from typing import Dict, List, Any
from haystack import component

from ...models import ICD10Code, ICD10Note, ICD10Rule

logger = logging.getLogger(__name__)


@component
class RuleDeriverComponent:
    """Derives deterministic rules from ICD-10 codes and notes (production logic)."""

    @component.output_types(rules=List[ICD10Rule], fy=str)
    def run(
        self, codes: List[ICD10Code], notes: List[ICD10Note], fy: str
    ) -> Dict[str, Any]:
        """Derives rules from parsed ICD-10 data.

        Args:
            codes: List of parsed codes.
            notes: List of parsed notes.
            fy: The fiscal year to process.
        """
        logger.info(
            f"Deriving production rules from {len(codes)} codes and {len(notes)} notes."
        )
        rules = []

        # 1. Map category3 to its codes for fast lookup
        cat3_to_codes: Dict[str, List[ICD10Code]] = {}
        for code_obj in codes:
            cat3 = code_obj.category3
            if cat3 not in cat3_to_codes:
                cat3_to_codes[cat3] = []
            cat3_to_codes[cat3].append(code_obj)

        # 2. Build a lookup from category3 to its sevenChrNote (if one exists).
        # sevenChrNote anchor_code may be the full category (e.g. "S43") or a broader
        # heading; we key by first 3 chars so the lookup aligns with category3.
        cat3_to_seventh_note: Dict[str, ICD10Note] = {
            n.anchor_code[:3]: n for n in notes if n.note_type == "sevenChrNote"
        }

        # 3. Derive 7th character requirement rules from code structure.
        # If any billable code in a category has 7 characters, the category requires
        # a 7th character. Link the corresponding sevenChrNote when available.
        for cat3, cat_codes in cat3_to_codes.items():
            needs_7th = any(
                len(c.code.replace(".", "")) >= 7 for c in cat_codes if c.is_billable
            )
            if not needs_7th:
                continue

            needs_x = any("X" in c.code.upper() for c in cat_codes)

            seventh_note = cat3_to_seventh_note.get(cat3)
            rule_id = f"rule_{fy}_{cat3}_requires_7th"
            rules.append(
                ICD10Rule(
                    rule_id=rule_id,
                    rule_type="requires_7th_char",
                    category3=cat3,
                    requires_7th=True,
                    requires_placeholder_x=needs_x,
                    min_base_chars_before_7th=6,
                    note_id=seventh_note.note_id if seventh_note else None,
                )
            )

        # 4. Derive exclusion and sequencing rules from notes
        for note in notes:
            if note.note_type not in [
                "excludes1",
                "excludes2",
                "codeFirst",
                "useAdditionalCode",
                "codeAlso",
            ]:
                continue

            rule_type_map = {
                "excludes1": "exclusion",
                "excludes2": "exclusion",
                "codeFirst": "sequencing",
                "useAdditionalCode": "sequencing",
                "codeAlso": "sequencing",
            }

            for target in note.targets:
                target_str = (
                    target.code or f"{target.range_start}-{target.range_end}"
                )
                rule_id = hashlib.md5(
                    f"{fy}{note.anchor_code}{note.note_type}{target_str}".encode()
                ).hexdigest()

                rules.append(
                    ICD10Rule(
                        rule_id=rule_id,
                        rule_type=rule_type_map.get(note.note_type, "other"),
                        exclusion_kind=(
                            note.note_type if "excludes" in note.note_type else None
                        ),
                        sequencing_kind=(
                            note.note_type
                            if "excludes" not in note.note_type
                            else None
                        ),
                        from_scope=note.anchor_code,
                        to_code=target_str,
                        note_id=note.note_id,
                    )
                )

        logger.info(f"Derived {len(rules)} production rules.")
        return {"rules": rules, "fy": fy}

    @component.output_types(rules=List[ICD10Rule], fy=str)
    async def run_async(
        self, codes: List[ICD10Code], notes: List[ICD10Note], fy: str
    ) -> Dict[str, Any]:
        """Async version of run."""
        return self.run(codes=codes, notes=notes, fy=fy)
