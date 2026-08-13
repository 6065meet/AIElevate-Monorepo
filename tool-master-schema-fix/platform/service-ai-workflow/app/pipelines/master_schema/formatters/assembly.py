"""Final master schema assembly component."""

import json
from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component
from app.pipelines.clinical_notes import (
    PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY,
)
from app.services.feature_flag_service import feature_flag_service
from app.utils.master_schema_normalization import normalize_master_schema_payload

logger = setup_logging()


@component
class MasterSchemaAssemblerNode:
    """Stage 8: Assemble all data streams into final master schema JSON.

    This component combines:
    - Claim object with financial/835 data (from Stage 3/4)
    - Policy enrichment: matched medical policies (from Stage 4B)
    - Clinical data: DAP, Physical Exam, HOPI, Orders, and Note PDFs (from Stage 6)
    - Frontend data: original 837, loop2000s, patient encounter (from Stages 6/7)

    The output is a JSON-serialized master schema document ready for
    Elasticsearch persistence.

    Inputs:
        claim_id: Claim identifier
        encounter_id: Encounter identifier (from Stage 1)
        trans_id: Transaction identifier
        org_id: Organization identifier
        claim_object: Enriched claim object with diagnosis codes (from Stage 4)
        dap: DAP notes data (from Stage 6 DAPFormatterNode)
        phys_ex: Physical exam data (from Stage 6 PhysicalExamFormatterNode)
        hopi: HOPI data (from Stage 6 HOPIFormatterNode)
        orders: Orders data (from Stage 6 OrdersFormatterNode)
        original_837: Reconstructed 837 claim (from Stage 7 X837ReconstructorNode)
        loop2000s: Loop 2000A/B segments (from Stage 7 X837ReconstructorNode)
        patient_encounter: Frontend encounter data
            (from Stage 6 FrontendEncounterFormatterNode)
        clinical_notes: Extracted clinical note records from PDFs
            (from Stage 6 ClinicalNoteTextExtractorNode)
        policy_enrichment: Policy enrichment data
            (from Stage 4B PolicyEnrichmentNode, optional)

    Outputs:
        result: JSON-serialized master schema document
    """

    @component.output_types(result=str)
    def run(
        self,
        claim_id: str,
        encounter_id: str,
        trans_id: str | None,
        org_id: str,
        claim_object: dict,
        dap: dict,
        phys_ex: dict,
        hopi: dict,
        orders: dict,
        original_837: str,
        loop2000s: str,
        patient_encounter: dict,
        clinical_notes: list[dict[str, Any]],
        policy_enrichment: dict | None = None,
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(result=str)
    async def run_async(
        self,
        claim_id: str,
        encounter_id: str,
        trans_id: str | None,
        org_id: str,
        claim_object: dict,
        dap: dict,
        phys_ex: dict,
        hopi: dict,
        orders: dict,
        original_837: str,
        loop2000s: str,
        patient_encounter: dict,
        clinical_notes: list[dict[str, Any]],
        policy_enrichment: dict | None = None,
    ) -> dict[str, Any]:
        """Assemble all data into final master schema JSON (async version).

        Args:
            claim_id: Claim identifier
            encounter_id: Encounter identifier
            trans_id: Transaction identifier
            org_id: Organization identifier
            claim_object: Enriched claim object dict containing 'claim' key
            dap: DAP notes data dict
            phys_ex: Physical examination data dict
            hopi: History of Present Illness data dict
            orders: Medical orders data dict
            original_837: Reconstructed 837 EDI string
            loop2000s: Loop 2000A/B provider and patient segments string
            patient_encounter: Frontend encounter data dict with
                'patient_encounter' key
            clinical_notes: Extracted clinical note records from PDFs
                (from ClinicalNoteTextExtractorNode).
            policy_enrichment: Policy enrichment data dict from
                PolicyEnrichmentNode (optional, may be None if PolicyBot
                is not configured)

        Returns:
            Dictionary with 'result' key containing JSON-serialized master schema.

        Raises:
            RuntimeError: If assembly fails due to missing/invalid data.

        """
        try:
            logger.info(
                f"Assembling master schema for claim_id={claim_id}, "
                f"encounter_id={encounter_id}, trans_id={trans_id}"
            )

            # Combine clinical data from Stage 6 formatters + clinical notes
            clinical_json = {
                **dap,
                **phys_ex,
                **hopi,
                **orders,
            }

            if await feature_flag_service.is_enabled(
                PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY, default=False
            ):
                clinical_json["clinical_notes"] = clinical_notes

            # Combine frontend/misc data from Stages 6 and 7
            frontend_json = {
                "original_837": original_837,
                "loop2000s": loop2000s,
                "patient_encounter": patient_encounter.get("patient_encounter"),
            }

            # Assemble the complete master schema document
            full_json = {
                "claim_id": claim_id,
                "encounter_id": encounter_id,
                "trans_id": trans_id,
                "status": "completed",
                "claim": claim_object.get("claim"),
                "clinical": {"historical": clinical_json},
                "misc": frontend_json,
                "org_id": org_id,
            }

            # Only include policy enrichment fields when the node produced data.
            # When the feature flag is off the node returns None, so these fields
            # are absent from the persisted ES document entirely.
            if policy_enrichment is not None:
                full_json["policy_bot_enrichment"] = policy_enrichment.get(
                    "policy_bot_enrichment", []
                )
                full_json["policy_bot_enrichment_timestamp"] = policy_enrichment.get(
                    "policy_bot_enrichment_timestamp"
                )

            normalize_master_schema_payload(full_json)

            # Serialize to JSON string
            json_payload = json.dumps(full_json)

            logger.info(f"Master schema assembly complete: {len(json_payload)} bytes")

            return {"result": json_payload}

        except Exception as e:
            logger.error(f"Master schema assembly failed: {e}")
            raise RuntimeError(f"Master schema assembly failed: {e}") from e
