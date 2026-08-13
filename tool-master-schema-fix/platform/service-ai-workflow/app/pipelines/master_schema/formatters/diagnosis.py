"""Diagnosis extraction and enrichment components for master schema."""

from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

logger = setup_logging()


@component
class DiagnosisCodeExtractorNode:
    """Extract unique diagnosis codes from claim object service lines.

    This component extracts all ICD-10 diagnosis codes from the claim's service
    lines for lookup in the medical codes index.
    """

    @component.output_types(dx_codes=list[str])
    def run(self, claim_object: dict) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(dx_codes=list[str])
    async def run_async(self, claim_object: dict) -> dict[str, Any]:
        """Extract unique diagnosis codes from claim object (async).

        Extracts both the primary diagnosis code and all secondary diagnosis
        codes from loop2300 for lookup in the medical codes index.

        Args:
            claim_object: The claim object from ClaimFormatterNode output.

        Returns:
            Dictionary containing 'dx_codes' as a deduplicated list of codes.

        """
        logger.info("Extracting diagnosis codes from claim object")

        dx_codes = []

        # Get primary diagnosis code from loop2300
        loop2300 = claim_object.get("claim", {}).get("loop2300", {})

        primary_dx = loop2300.get("primaryDiagnosisCode")
        if primary_dx:
            dx_codes.append(primary_dx)

        # Get secondary diagnosis codes from loop2300
        secondary_codes = loop2300.get("diagnosisCodes", [])
        if secondary_codes:
            dx_codes.extend(secondary_codes)

        # Deduplicate while preserving order
        seen = set()
        unique_codes = []
        for code in dx_codes:
            if code and code not in seen:
                seen.add(code)
                unique_codes.append(code)

        logger.info(f"Extracted {len(unique_codes)} unique diagnosis codes")

        return {"dx_codes": unique_codes}


@component
class DiagnosisCodeEnricherNode:
    """Enrich claim object with diagnosis code descriptions from Elasticsearch.

    This component takes the Elasticsearch response containing ICD-10 code
    descriptions and enriches the claim object's service lines with those
    descriptions.
    """

    @component.output_types(enriched_claim_object=dict)
    def run(self, es_response: dict, claim_object: dict) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(enriched_claim_object=dict)
    async def run_async(
        self,
        es_response: dict,
        claim_object: dict,
    ) -> dict[str, Any]:
        """Enrich claim object with diagnosis code descriptions (async).

        Args:
            es_response: Elasticsearch response from DiagnosisCodeRetrieverNode.
            claim_object: The claim object to enrich.

        Returns:
            Dictionary containing 'enriched_claim_object' with descriptions added.

        """
        logger.info("Enriching claim object with diagnosis code descriptions")

        dx_descriptions: list[dict] = []

        # Step 1: Build a code -> description mapping from ES inner_hits response
        # ES returns _inner_hits (with underscore) containing matched nested objects
        code_description_map: dict[str, str] = {}

        for hit in es_response.get("hits", {}).get("hits", []):
            # ES returns _inner_hits (with underscore prefix)
            inner_hits = hit.get("_inner_hits", hit.get("inner_hits", {}))
            dx_hits = inner_hits.get("dx", {}).get("hits", {}).get("hits", [])

            for dx in dx_hits:
                source = dx.get("_source", {})
                code = source.get("code")
                description = source.get("description")
                if code and description:
                    code_description_map[code] = description

        logger.info(f"Built description map for {len(code_description_map)} codes")

        # Step 2: Build enriched diagnosis codes list from primary + secondary codes
        # Get codes in order: primary first, then secondaries from loop2300
        loop2300 = claim_object.get("claim", {}).get("loop2300", {})
        primary_dx = loop2300.get("primaryDiagnosisCode")
        secondary_codes = loop2300.get("diagnosisCodes", [])

        # Build ordered list: primary first, then secondaries
        all_codes = []
        if primary_dx:
            all_codes.append(primary_dx)
        all_codes.extend(secondary_codes or [])

        # Build enriched list with descriptions
        for code in all_codes:
            if code in code_description_map and not any(
                d["code"] == code for d in dx_descriptions
            ):
                dx_descriptions.append(
                    {
                        "code": code,
                        "description": code_description_map[code],
                    }
                )

        # Step 3: Assign enriched diagnosis codes to each service line
        for service_line in claim_object.get("claim", {}).get("serviceLines", []):
            submission_line = service_line.get("submission", {})
            # Replace diagnosisCodes with enriched version
            submission_line["diagnosisCodes"] = dx_descriptions

        logger.info(
            f"Enriched claim with {len(dx_descriptions)} diagnosis code descriptions"
        )

        return {"enriched_claim_object": claim_object}
