import logging
from typing import Dict, List, Any
from haystack import component
from elasticsearch.helpers import bulk

from ...models import ICD10Code, ICD10Note, ICD10Rule
from ...utils.es_client import get_es_client

logger = logging.getLogger(__name__)


@component
class ESIndexerComponent:
    """Component to index ICD-10 data into Elasticsearch."""

    def __init__(self, es_host: str | None = None):
        """Initialize the ES client."""
        self.es_client = get_es_client(host=es_host)

    @component.output_types(
        fy=str, codes_indexed=int, notes_indexed=int, rules_indexed=int, success=bool
    )
    def run(
        self,
        codes: List[ICD10Code],
        notes: List[ICD10Note],
        rules: List[ICD10Rule],
        fy: str,
    ) -> Dict[str, Any]:
        """Indexes codes, notes, and rules into ES.

        Args:
            codes: List of codes.
            notes: List of notes.
            rules: List of rules.
            fy: The fiscal year to process.
        """
        fy_lower = fy.lower()
        indices = {
            "codes": f"icd10_codes_fy{fy_lower}",
            "notes": f"icd10_notes_fy{fy_lower}",
            "rules": f"icd10_rules_fy{fy_lower}",
        }

        # Create indices with mappings
        self._create_indices(indices)

        # Bulk index codes
        code_actions = [
            {"_index": indices["codes"], "_id": c.code, "_source": c.model_dump()}
            for c in codes
        ]

        # Bulk index notes
        note_actions = [
            {"_index": indices["notes"], "_id": n.note_id, "_source": n.model_dump()}
            for n in notes
        ]

        # Bulk index rules
        rule_actions = [
            {"_index": indices["rules"], "_id": r.rule_id, "_source": r.model_dump()}
            for r in rules
        ]

        logger.info(
            f"Indexing {len(codes)} codes, {len(notes)} notes, and {len(rules)} rules for FY{fy}."
        )

        try:
            bulk(self.es_client, code_actions)
            bulk(self.es_client, note_actions)
            bulk(self.es_client, rule_actions)

            # Promote aliases
            self._promote_aliases(indices)

            return {
                "fy": fy,
                "codes_indexed": len(codes),
                "notes_indexed": len(notes),
                "rules_indexed": len(rules),
                "success": True,
            }
        except Exception as e:
            logger.error(f"Error during indexing: {e}")
            return {
                "fy": fy,
                "codes_indexed": 0,
                "notes_indexed": 0,
                "rules_indexed": 0,
                "success": False,
            }

    def _create_indices(self, indices: Dict[str, str]):
        """Creates indices with appropriate mappings if they don't exist."""
        # Codes index mapping
        codes_mapping = {
            "mappings": {
                "properties": {
                    "code": {"type": "keyword"},
                    "short_desc": {
                        "type": "text",
                        "fields": {"raw": {"type": "keyword"}},
                    },
                    "long_desc": {"type": "text"},
                    "chapter": {"type": "keyword"},
                    "chapter_range": {"type": "keyword"},
                    "category3": {"type": "keyword"},
                    "parent_code": {"type": "keyword"},
                    "is_billable": {"type": "boolean"},
                    "is_header": {"type": "boolean"},
                    "effective_fy": {"type": "keyword"},
                    "effective_start": {"type": "date"},
                    "effective_end": {"type": "date"},
                }
            }
        }

        # Notes index mapping
        notes_mapping = {
            "mappings": {
                "properties": {
                    "note_id": {"type": "keyword"},
                    "note_type": {"type": "keyword"},
                    "anchor_code": {"type": "keyword"},
                    "applies_to": {"type": "keyword"},
                    "targets": {
                        "type": "nested",
                        "properties": {
                            "code": {"type": "keyword"},
                            "range_start": {"type": "keyword"},
                            "range_end": {"type": "keyword"},
                        },
                    },
                    "note_text": {"type": "text"},
                    "effective_fy": {"type": "keyword"},
                }
            }
        }

        # Rules index mapping
        rules_mapping = {
            "mappings": {
                "properties": {
                    "rule_id": {"type": "keyword"},
                    "rule_type": {"type": "keyword"},
                    "category3": {"type": "keyword"},
                    "exclusion_kind": {"type": "keyword"},
                    "sequencing_kind": {"type": "keyword"},
                    "from_scope": {"type": "keyword"},
                    "to_code": {"type": "keyword"},
                    "requires_7th": {"type": "boolean"},
                    "requires_placeholder_x": {"type": "boolean"},
                    "min_base_chars_before_7th": {"type": "integer"},
                    "note_id": {"type": "keyword"},
                }
            }
        }

        mappings = {
            "codes": codes_mapping,
            "notes": notes_mapping,
            "rules": rules_mapping,
        }

        for key, index_name in indices.items():
            if not self.es_client.indices.exists(index=index_name):
                logger.info(f"Creating index {index_name}.")
                self.es_client.indices.create(index=index_name, **mappings[key])

    def _promote_aliases(self, indices: Dict[str, str]):
        """Promotes '_current' aliases to the newly indexed indices."""
        for key, index_name in indices.items():
            alias_name = f"icd10_{key}_current"

            # Check if the alias already exists
            actions = []
            if self.es_client.indices.exists_alias(name=alias_name):
                # Remove the alias from every index currently holding it
                current = self.es_client.indices.get_alias(name=alias_name)
                for old_index in current:
                    actions.append({"remove": {"index": old_index, "alias": alias_name}})

            # Add the alias to the new index
            actions.append({"add": {"index": index_name, "alias": alias_name}})

            logger.info(f"Promoting alias {alias_name} to {index_name}.")
            try:
                self.es_client.indices.update_aliases(body={"actions": actions})
            except Exception as e:
                logger.error(f"Failed to promote alias {alias_name}: {e}")
                # We don't raise here to allow other aliases to be promoted, 
                # but in a real scenario, we might want to fail the whole process.

    @component.output_types(
        fy=str, codes_indexed=int, notes_indexed=int, rules_indexed=int, success=bool
    )
    async def run_async(
        self,
        codes: List[ICD10Code],
        notes: List[ICD10Note],
        rules: List[ICD10Rule],
        fy: str,
    ) -> Dict[str, Any]:
        """Async version of run."""
        return self.run(codes=codes, notes=notes, rules=rules, fy=fy)
