"""Components to format and transform claim data for downstream processing."""

import json
from typing import Any

from app.observability import described_component as component


def build_working_memory(elastic_doc: dict[str, Any]) -> dict[str, Any]:
    """Build a compact working-memory object from the raw ES doc.

    Keeps it small, serializable, and consistent for downstream agents.

    Args:
        elastic_doc: The raw Elasticsearch document containing claim data.

    Returns:
        A dictionary containing:
          - service_lines: List of service lines from the claim
          - dap: Diagnostic assessment results
          - orders: Clinical orders history
          - phys_ex: Physical examination history
          - hopi: History of present illness
          - procedures: Deduplicated list of CPT codes with descriptions
          - loop2000s: JSON string of loop2000s data
          - original_837: JSON string of original EDI data
          - person_id: Patient person ID
          - practice_id: Practice ID
          - claim_id_nbr: Claim ID number
          - service_date: Date of service

    """
    service_lines = elastic_doc["claim"]["serviceLines"]
    service_date = service_lines[0]["submission"]["serviceDate"]

    cpt_codes = []
    for service_line in service_lines:
        submission_line = service_line["submission"]
        cpt_code = submission_line["procedureCode"][:5]
        cpt_description = submission_line["procedureDescription"]
        code_and_desc = f"{cpt_code} - {cpt_description}"
        cpt_codes.append(code_and_desc)

    return {
        "service_lines": service_lines,
        "dap": str(elastic_doc["clinical"]["historical"]["dap"]),
        "orders": str(elastic_doc["clinical"]["historical"]["orders"]),
        "phys_ex": str(elastic_doc["clinical"]["historical"]["physical_exam_history"]),
        "hopi": str(elastic_doc["clinical"]["historical"]["hopi"]),
        "procedures": str(list(set(cpt_codes))),
        "loop2000s": json.dumps(elastic_doc["misc"]["loop2000s"]),
        "original_837": json.dumps(elastic_doc["misc"]["original_837"]),
        "person_id": str(elastic_doc["misc"]["patient_encounter"][0]["person_id"]),
        "practice_id": str(elastic_doc["misc"]["patient_encounter"][0]["practice_id"]),
        "claim_id_nbr": str(elastic_doc["claim"]["claimIdNumber"]),
        "service_date": service_date,
    }


@component
class ClaimFormatterNode:
    """Node to format raw claim documents into working memory structures.

    Transforms raw Elasticsearch documents into compact, serializable working
    memory objects suitable for downstream agent processing.
    """

    @component.output_types(working_memory=dict[str, Any])
    def run(self, claim: dict[str, Any]) -> dict[str, Any]:
        """Transform a raw claim document into working memory format.

        Args:
            claim: Raw Elasticsearch claim document.

        Returns:
            Dictionary containing the formatted working memory under "working_memory".

        Raises:
            ValueError: If the claim document is missing required fields.

        """
        return self._format_claim(claim)

    @component.output_types(working_memory=dict[str, Any])
    async def run_async(self, claim: dict[str, Any]) -> dict[str, Any]:
        """Async variant to transform a raw claim document into working memory format.

        Args:
            claim: Raw Elasticsearch claim document.

        Returns:
            Dictionary containing the formatted working memory under "working_memory".

        Raises:
            ValueError: If the claim document is missing required fields.

        """
        return self._format_claim(claim)

    def _format_claim(self, claim: dict[str, Any]) -> dict[str, Any]:
        """Format claims into working memory.

        Args:
            claim: Raw Elasticsearch claim document.

        Returns:
            Dictionary containing the formatted working memory under "working_memory".

        Raises:
            ValueError: If the claim document is missing required fields.

        """
        if not claim:
            raise ValueError("Claim document cannot be empty")

        try:
            working_memory = build_working_memory(claim)
            return {"working_memory": working_memory}
        except KeyError as e:
            raise ValueError(f"Claim document is missing required field: {e}") from e
        except Exception as e:
            raise RuntimeError(
                f"Failed to format claim into working memory: {e}"
            ) from e
