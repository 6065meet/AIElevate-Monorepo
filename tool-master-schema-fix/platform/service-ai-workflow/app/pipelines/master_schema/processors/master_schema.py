"""End-to-end master schema generation pipeline."""

from typing import Any

from haystack import super_component

from .pipeline_builder import OUTPUT_MAPPING, build_master_schema_pipeline
from .runtime import build_run_inputs


@super_component
class MasterSchemaProcessor:
    """SuperComponent that orchestrates the complete master schema workflow.

    This pipeline coordinates all stages of master schema generation:
    1. Claim and encounter retrieval from database
    2. Parallel financial data queries (trans_detail, adjustments, claim loops)
    2B. Plan mapping via ML-augmented hybrid search (parallel with Stages 3-4)
    3. Claim object formation (merge financial data into 837/835 structure)
    4. Diagnosis code enrichment and mapping
    4B. Policy enrichment via PolicyBot (uses plan mapping result + MCP)
    5. Encounter timestamp retrieval
    6. Parallel clinical/frontend data queries
       (DAP, Physical Exam, Orders, HOPI, Frontend Encounter)
    7. Original 837 reconstruction
    8. Final JSON assembly (includes policy enrichment data)
    9. Persistence to Elasticsearch

    Data flows through multiple stages with strategic parallelization
    for efficiency while maintaining data dependencies.

    Inputs:
        claim_id: Claim identifier
        trans_id: Transaction identifier for remittance data
        connection_id: Database connection identifier
        org_id: Organization identifier for multi-tenant isolation

    Outputs:
        claim_id: Claim identifier extracted from claim object
        elastic_write_result: Elasticsearch save result with doc_id and status
    """

    def __init__(self) -> None:
        """Initialize the master schema processor pipeline."""
        self.pipeline = build_master_schema_pipeline()
        self.output_mapping = OUTPUT_MAPPING

    async def run_async(
        self,
        claim_id: str,
        trans_id: str | None,
        connection_id: str,
        org_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Run the complete master schema generation pipeline (async version).

        Routes inputs to the internal pipeline and returns combined outputs.

        Args:
            claim_id: Claim identifier for retrieval
            trans_id: Transaction identifier for remittance (835) data
            connection_id: Database connection identifier
            org_id: Organization ID for multi-tenant isolation
            **kwargs: Additional optional parameters

        Returns:
            Dictionary with pipeline results including:
                - master_schema: Complete assembled master schema document
                - elasticsearch_result: Indexing confirmation from ES
                - claim_data: Formatted claim with financial details
                - clinical_data: Aggregated clinical evidence
                - frontend_data: UI-ready patient encounter data
                - original_837: Reconstructed 837 claim file

        """
        # Determine which components to include outputs from based on
        # output_mapping. This is necessary because Haystack only returns
        # leaf component outputs by default
        include_outputs_from = {path.split(".")[0] for path in self.output_mapping}

        # Run the pipeline and get raw outputs
        pipeline_outputs = await self.pipeline.run_async(
            data=build_run_inputs(
                claim_id=claim_id,
                trans_id=trans_id,
                connection_id=connection_id,
                org_id=org_id,
            ),
            include_outputs_from=include_outputs_from,
        )

        mapped = self._map_explicit_outputs(pipeline_outputs, self.output_mapping)
        if not mapped.get("claim_id"):
            mapped["claim_id"] = claim_id
        # Drop the full outputs dict so the GC can reclaim all intermediate
        # retriever / formatter payloads (clinical data, financial loops,
        # 837 reconstruction, etc.) that are still alive only through this
        # reference.
        del pipeline_outputs
        return mapped

    def run(
        self,
        claim_id: str,
        trans_id: str | None,
        connection_id: str,
        org_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Run the complete master schema generation pipeline (sync wrapper).

        This is a synchronous wrapper around the async implementation.
        Not recommended for production async code.

        Args:
            claim_id: Claim identifier for retrieval
            trans_id: Transaction identifier for remittance (835) data
            connection_id: Database connection identifier
            org_id: Organization ID for multi-tenant isolation
            **kwargs: Additional optional parameters

        Returns:
            Dictionary with pipeline results from all stages.

        """
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )
