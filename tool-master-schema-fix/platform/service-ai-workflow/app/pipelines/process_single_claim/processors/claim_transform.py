"""Components to format and transform master-schema claim data downstream.

The enhanced single-claim path retrieves already-assembled master-schema claim
documents. ``ClaimFormatterNode`` narrows that document to the fields needed by
downstream remediation stages, including the upstream ``policy_bot_enrichment``
used by enhanced coverage analysis.
"""

import json
from typing import Any

from app.observability import described_component as component


def build_working_memory(
    elastic_doc: dict[str, Any], organization_id: str
) -> dict[str, Any]:
    """Build a compact working-memory object from the raw ES doc.

    Keeps it small, serializable, and consistent for downstream agents.

    Args:
        elastic_doc: The raw Elasticsearch document containing claim data.
        organization_id: Organization identifier from pipeline input.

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
          - coverage_state: State used for CMS local coverage lookups
          - organization_id: Organization identifier
          - payer_id: Payer ID
          - payer_name: Payer name
          - payer_alias: Payer alias
          - patient: Raw patient object for frontend mapping
          - provider: Raw provider object for frontend mapping
          - patient_encounter: First patient encounter record
          - source_created_at: Source claim create timestamp
          - source_modified_at: Source claim modify timestamp
          - source_claim_guid: Source claim GUID
          - policy_bot_enrichment: Upstream line-level policy candidates

    """
    claim = elastic_doc["claim"]
    misc = elastic_doc["misc"]
    service_lines = elastic_doc["claim"]["serviceLines"]
    service_date = service_lines[0]["submission"]["serviceDate"]
    loop2000b = claim.get("loop2000b", {})
    payer = loop2000b.get("payer", {})
    subscriber = loop2000b.get("subscriber", {})
    patient = claim.get("loop2000b", {}).get("patient", {})
    loop2000a_provider = (claim.get("loop2000a") or {}).get("provider") or {}
    loop2300 = claim.get("loop2300") or {}
    provider = loop2300.get("renderingProvider", {})
    service_facility = loop2300.get("serviceFacility") or {}
    coverage_state = service_facility.get("state") or loop2000a_provider.get("state")
    patient_encounter = (misc.get("patient_encounter") or [{}])[0]

    cpt_codes = []
    for service_line in service_lines:
        submission_line = service_line["submission"]
        # Truncate to 5 chars to strip EHR-appended suffixes (e.g. "G0506mds" → "G0506").  # noqa: E501
        submission_line["procedureCode"] = submission_line["procedureCode"][:5]
        cpt_code = submission_line["procedureCode"]
        cpt_description = submission_line["procedureDescription"]
        code_and_desc = f"{cpt_code} - {cpt_description}"
        cpt_codes.append(code_and_desc)

    clinical_notes_raw = (
        elastic_doc.get("clinical", {}).get("historical", {}).get("clinical_notes")
        or []
    )
    clinical_notes_texts = []
    for note in clinical_notes_raw:
        if note.get("text_extraction_status") == "success":
            text = note.get("extracted_text", "")
            if text:
                image_id = note.get("image_id", "Unknown ID")
                clinical_notes_texts.append(f"--- NOTE {image_id} ---\n{text}")

    return {
        "service_lines": service_lines,
        "dap": str(elastic_doc["clinical"]["historical"]["dap"]),
        "orders": str(elastic_doc["clinical"]["historical"]["orders"]),
        "phys_ex": str(elastic_doc["clinical"]["historical"]["physical_exam_history"]),
        "hopi": str(elastic_doc["clinical"]["historical"]["hopi"]),
        "clinical_notes": (
            "\n\n".join(clinical_notes_texts) if clinical_notes_texts else ""
        ),
        "procedures": str(list(set(cpt_codes))),
        "loop2000s": json.dumps(misc["loop2000s"]),
        "original_837": str(misc.get("original_837", "")),
        "person_id": str(patient_encounter.get("person_id", "")),
        "practice_id": str(patient_encounter.get("practice_id", "")),
        "claim_id_nbr": str(claim["claimIdNumber"]),
        "service_date": service_date,
        "coverage_state": str(coverage_state or ""),
        "organization_id": organization_id,
        "payer_id": str(payer.get("id", "")),
        "payer_name": str(payer.get("name", "")),
        "payer_alias": str(payer.get("aliasName") or payer.get("alias_name") or ""),
        "payer_claim_type": str(
            subscriber.get("claimType")
            or _extract_claim_type_from_loop2000s(misc.get("loop2000s"))
            or ""
        ),
        "payer_address": str(payer.get("address", "")),
        "payer_city": str(payer.get("city", "")),
        "payer_state": str(payer.get("state", "")),
        "payer_zip": str(payer.get("zip", "")),
        "patient": patient,
        "provider": provider,
        "patient_encounter": patient_encounter,
        "source_created_at": claim.get("createTimestamp", ""),
        "source_modified_at": claim.get("modifyTimestamp", ""),
        "source_claim_guid": str(elastic_doc.get("claim_id", "")),
        "policy_bot_enrichment": elastic_doc.get("policy_bot_enrichment") or [],
    }


def _extract_claim_type_from_loop2000s(loop2000s: Any) -> str | None:
    """Extract SBR09 claim filing indicator from raw loop2000s text."""
    if isinstance(loop2000s, list):
        text = "~".join(str(item) for item in loop2000s)
    else:
        text = str(loop2000s or "")

    for segment in text.split("~"):
        if not segment.startswith("SBR*"):
            continue
        parts = segment.split("*")
        if len(parts) > 9 and parts[9].strip():
            return parts[9].strip()
    return None


@component
class ClaimFormatterNode:
    """Node to format raw claim documents into working memory structures.

    Transforms raw Elasticsearch documents into compact, serializable working
    memory objects suitable for downstream agent processing. For enhanced
    single-claim, this includes exposing upstream line-level policy enrichment
    from the master-schema claim document.
    """

    @component.output_types(
        service_lines=list[dict[str, Any]],
        service_date=str,
        hopi=str,
        phys_ex=str,
        dap=str,
        orders=str,
        organization_id=str,
        claim_id_nbr=str,
        coverage_state=str,
        payer_id=str,
        payer_name=str,
        payer_alias=str,
        payer_claim_type=str,
        patient=dict[str, Any],
        provider=dict[str, Any],
        patient_encounter=dict[str, Any],
        original_837=str,
        source_created_at=str,
        source_modified_at=str,
        source_claim_guid=str,
        policy_bot_enrichment=list[dict[str, Any]],
        clinical_notes=str,
        frontend_context=dict[str, Any],
    )
    def run(self, claim: dict[str, Any], organization_id: str) -> dict[str, Any]:
        """Transform a raw claim document into minimal claim memory fields.

        Args:
            claim: Raw Elasticsearch claim document.
            organization_id: Organization identifier from pipeline input.

        Returns:
            Dictionary containing only the memory fields required downstream.

        Raises:
            ValueError: If the claim document is missing required fields.

        """
        return self._format_claim(claim, organization_id)

    @component.output_types(
        service_lines=list[dict[str, Any]],
        service_date=str,
        hopi=str,
        phys_ex=str,
        dap=str,
        orders=str,
        organization_id=str,
        claim_id_nbr=str,
        coverage_state=str,
        payer_id=str,
        payer_name=str,
        payer_alias=str,
        payer_claim_type=str,
        patient=dict[str, Any],
        provider=dict[str, Any],
        patient_encounter=dict[str, Any],
        original_837=str,
        source_created_at=str,
        source_modified_at=str,
        source_claim_guid=str,
        policy_bot_enrichment=list[dict[str, Any]],
        clinical_notes=str,
        frontend_context=dict[str, Any],
    )
    async def run_async(
        self, claim: dict[str, Any], organization_id: str
    ) -> dict[str, Any]:
        """Async variant to transform a raw claim document into minimal fields.

        Args:
            claim: Raw Elasticsearch claim document.
            organization_id: Organization identifier from pipeline input.

        Returns:
            Dictionary containing only the memory fields required downstream.

        Raises:
            ValueError: If the claim document is missing required fields.

        """
        return self._format_claim(claim, organization_id)

    def _format_claim(
        self, claim: dict[str, Any], organization_id: str
    ) -> dict[str, Any]:
        """Format claims into minimal claim memory fields.

        Args:
            claim: Raw Elasticsearch claim document.
            organization_id: Organization identifier from pipeline input.

        Returns:
            Dictionary containing only the memory fields required downstream.

        Raises:
            ValueError: If the claim document is missing required fields.

        """
        if not claim:
            raise ValueError("Claim document cannot be empty")

        try:
            working_memory = build_working_memory(claim, organization_id)
            frontend_context = {
                "organization_id": working_memory["organization_id"],
                "claim_id_nbr": working_memory["claim_id_nbr"],
                "coverage_state": working_memory["coverage_state"],
                "payer_id": working_memory["payer_id"],
                "payer_name": working_memory["payer_name"],
                "payer_alias": working_memory["payer_alias"],
                "payer_claim_type": working_memory["payer_claim_type"],
                "payer_address": working_memory["payer_address"],
                "payer_city": working_memory["payer_city"],
                "payer_state": working_memory["payer_state"],
                "payer_zip": working_memory["payer_zip"],
                "patient_encounter": working_memory["patient_encounter"],
                "patient": working_memory["patient"],
                "provider": working_memory["provider"],
                "original_837": working_memory["original_837"],
                "source_created_at": working_memory["source_created_at"],
                "source_modified_at": working_memory["source_modified_at"],
                "source_claim_guid": working_memory["source_claim_guid"],
                "service_lines": working_memory["service_lines"],
            }
            return {
                "service_lines": working_memory["service_lines"],
                "service_date": working_memory["service_date"],
                "hopi": working_memory["hopi"],
                "phys_ex": working_memory["phys_ex"],
                "dap": working_memory["dap"],
                "orders": working_memory["orders"],
                "organization_id": working_memory["organization_id"],
                "claim_id_nbr": working_memory["claim_id_nbr"],
                "coverage_state": working_memory["coverage_state"],
                "payer_id": working_memory["payer_id"],
                "payer_name": working_memory["payer_name"],
                "payer_alias": working_memory["payer_alias"],
                "payer_claim_type": working_memory["payer_claim_type"],
                "patient": working_memory["patient"],
                "provider": working_memory["provider"],
                "patient_encounter": working_memory["patient_encounter"],
                "original_837": working_memory["original_837"],
                "source_created_at": working_memory["source_created_at"],
                "source_modified_at": working_memory["source_modified_at"],
                "source_claim_guid": working_memory["source_claim_guid"],
                "policy_bot_enrichment": working_memory["policy_bot_enrichment"],
                "clinical_notes": working_memory["clinical_notes"],
                "frontend_context": frontend_context,
            }
        except KeyError as e:
            raise ValueError(f"Claim document is missing required field: {e}") from e
        except Exception as e:
            raise RuntimeError(
                f"Failed to format claim into working memory: {e}"
            ) from e
