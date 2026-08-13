"""End-to-end master schema generation pipeline."""

from typing import Any

from haystack import AsyncPipeline, super_component

from app.components.formatters.master_schema import (
    ClaimFormatterNode,
    DAPFormatterNode,
    DiagnosisCodeEnricherNode,
    DiagnosisCodeExtractorNode,
    EncounterTimestampFormatterNode,
    FrontendEncounterFormatterNode,
    HOPIFormatterNode,
    MasterSchemaAssemblerNode,
    OrdersFormatterNode,
    OutputFormatterNode,
    PhysicalExamFormatterNode,
    X837ReconstructorNode,
)
from app.components.gateways.master_schema import (
    AdjustmentsRetrieverNode,
    DAPRetrieverNode,
    DiagnosisCodeRetrieverNode,
    ElasticsearchPusherNode,
    EncounterRetrieverNode,
    EncounterTimestampRetrieverNode,
    FrontendEncounterRetrieverNode,
    HOPIRetrieverNode,
    Loop2000BRetrieverNode,
    Loop2300And2000ARetrieverNode,
    Loop2400RetrieverNode,
    OrdersRetrieverNode,
    PhysicalExamRetrieverNode,
    TransDetailRetrieverNode,
)


@super_component
class MasterSchemaProcessor:
    """SuperComponent that orchestrates the complete master schema workflow.

    This pipeline coordinates all stages of master schema generation:
    1. Claim and encounter retrieval from database
    2. Parallel financial data queries (trans_detail, adjustments, claim loops)
    3. Claim object formation (merge financial data into 837/835 structure)
    4. Diagnosis code enrichment and mapping
    5. Encounter timestamp retrieval
    6. Parallel clinical/frontend data queries
       (DAP, Physical Exam, Orders, HOPI, Frontend Encounter)
    7. Original 837 reconstruction
    8. Final JSON assembly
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
        self.pipeline = AsyncPipeline()

        # ====================================================================
        # OUTPUT MAPPING: Expose terminal node outputs to parent pipelines
        # ====================================================================
        # Without explicit output_mapping, super_component outputs are NOT
        # accessible to parent pipelines. This maps internal component outputs
        # to stable external output names.
        self.output_mapping = {
            "output_formatter.claim_id": "claim_id",
            "output_formatter.elastic_write_result": "elastic_write_result",
            "elasticsearch_pusher.master_schema_json": "master_schema_json",
        }

        # ====================================================================
        # STAGE 1: Encounter & Person Retrieval
        # ====================================================================
        self.pipeline.add_component("encounter_retriever", EncounterRetrieverNode())

        # ====================================================================
        # STAGE 2: Parallel Financial Data Queries
        # ====================================================================
        # All 5 queries execute in parallel when they receive inputs
        self.pipeline.add_component(
            "trans_detail_retriever", TransDetailRetrieverNode()
        )
        self.pipeline.add_component("adjustments_retriever", AdjustmentsRetrieverNode())
        self.pipeline.add_component(
            "loop_2300_2000a_retriever", Loop2300And2000ARetrieverNode()
        )
        self.pipeline.add_component("loop_2400_retriever", Loop2400RetrieverNode())
        self.pipeline.add_component("loop_2000b_retriever", Loop2000BRetrieverNode())

        # NOTE: Pipeline connections are implicit in AsyncPipeline.
        # Stage 2 retrievers receive claim_id and connection_id from
        # initial run_async inputs.

        # ====================================================================
        # STAGE 3: Claim Object Formation
        # ====================================================================
        # ClaimFormatterNode: Merge trans_detail + adjustments + loops into
        # unified claim object with financial data following 837/835 structure
        self.pipeline.add_component("claim_formatter", ClaimFormatterNode())

        # Connect Stage 2 outputs to Stage 3 formatter
        self.pipeline.connect(
            "trans_detail_retriever.trans_detail", "claim_formatter.trans_detail"
        )
        self.pipeline.connect(
            "adjustments_retriever.adjustments", "claim_formatter.adjustments"
        )
        self.pipeline.connect(
            "loop_2300_2000a_retriever.loop_2300_2000a",
            "claim_formatter.loop_2300_2000a",
        )
        self.pipeline.connect(
            "loop_2000b_retriever.loop_2000b", "claim_formatter.loop_2000b"
        )
        self.pipeline.connect(
            "loop_2400_retriever.loop_2400", "claim_formatter.loop_2400"
        )

        # ====================================================================
        # STAGE 4: Diagnosis Code Enrichment
        # ====================================================================
        # DiagnosisCodeExtractorNode: Extract dx codes from claim object
        # DiagnosisCodeRetrieverNode: Query ES medical_codes index for descriptions
        # DiagnosisCodeEnricherNode: Add descriptions to claim object
        self.pipeline.add_component("dx_code_extractor", DiagnosisCodeExtractorNode())
        self.pipeline.add_component("dx_code_retriever", DiagnosisCodeRetrieverNode())
        self.pipeline.add_component("dx_code_enricher", DiagnosisCodeEnricherNode())

        # Connect Stage 3 output to Stage 4
        self.pipeline.connect(
            "claim_formatter.claim_object", "dx_code_extractor.claim_object"
        )
        self.pipeline.connect(
            "dx_code_extractor.dx_codes", "dx_code_retriever.dx_codes"
        )
        self.pipeline.connect(
            "dx_code_retriever.es_response", "dx_code_enricher.es_response"
        )
        self.pipeline.connect(
            "claim_formatter.claim_object", "dx_code_enricher.claim_object"
        )

        # ====================================================================
        # STAGE 5: Encounter Timestamp Retrieval
        # ====================================================================
        # EncounterTimestampRetrieverNode: Query patient_encounter for timestamp
        # EncounterTimestampFormatterNode: Format and calculate 4 months prior
        self.pipeline.add_component(
            "encounter_timestamp_retriever", EncounterTimestampRetrieverNode()
        )
        self.pipeline.add_component(
            "encounter_timestamp_formatter", EncounterTimestampFormatterNode()
        )

        # Connect Stage 1 enc_id to Stage 5
        self.pipeline.connect(
            "encounter_retriever.enc_id", "encounter_timestamp_retriever.enc_id"
        )
        self.pipeline.connect(
            "encounter_timestamp_retriever.timestamp_data",
            "encounter_timestamp_formatter.timestamp_data",
        )

        # ====================================================================
        # STAGE 6: Parallel Clinical Data Queries
        # ====================================================================
        # All clinical queries execute in parallel when they receive inputs
        # from Stage 1 (person_id) and Stage 5 (encounter_timestamp)

        # Physical Exam History
        self.pipeline.add_component(
            "physical_exam_retriever", PhysicalExamRetrieverNode()
        )
        self.pipeline.add_component(
            "physical_exam_formatter", PhysicalExamFormatterNode()
        )

        # Connect Stage 1 person_id and Stage 5 timestamp to Physical Exam
        self.pipeline.connect(
            "encounter_retriever.person_id", "physical_exam_retriever.person_id"
        )
        self.pipeline.connect(
            "encounter_timestamp_formatter.encounter_timestamp",
            "physical_exam_retriever.encounter_timestamp",
        )
        self.pipeline.connect(
            "physical_exam_retriever.physical_exam_data",
            "physical_exam_formatter.physical_exam_data",
        )

        # HOPI (History of Present Illness)
        self.pipeline.add_component("hopi_retriever", HOPIRetrieverNode())
        self.pipeline.add_component("hopi_formatter", HOPIFormatterNode())

        # Connect Stage 1 person_id and Stage 5 timestamp to HOPI
        self.pipeline.connect(
            "encounter_retriever.person_id", "hopi_retriever.person_id"
        )
        self.pipeline.connect(
            "encounter_timestamp_formatter.encounter_timestamp",
            "hopi_retriever.encounter_timestamp",
        )
        self.pipeline.connect(
            "hopi_retriever.hopi_data",
            "hopi_formatter.hopi_data",
        )

        # Orders History
        self.pipeline.add_component("orders_retriever", OrdersRetrieverNode())
        self.pipeline.add_component("orders_formatter", OrdersFormatterNode())

        # Connect Stage 1 person_id and Stage 5 timestamp to Orders
        self.pipeline.connect(
            "encounter_retriever.person_id", "orders_retriever.person_id"
        )
        self.pipeline.connect(
            "encounter_timestamp_formatter.encounter_timestamp",
            "orders_retriever.encounter_timestamp",
        )
        self.pipeline.connect(
            "orders_retriever.orders_data",
            "orders_formatter.orders_data",
        )

        # DAP (Diagnosis/Assessment/Plan) History
        self.pipeline.add_component("dap_retriever", DAPRetrieverNode())
        self.pipeline.add_component("dap_formatter", DAPFormatterNode())

        # Connect Stage 1 person_id and Stage 5 timestamp to DAP
        self.pipeline.connect(
            "encounter_retriever.person_id", "dap_retriever.person_id"
        )
        self.pipeline.connect(
            "encounter_timestamp_formatter.encounter_timestamp",
            "dap_retriever.encounter_timestamp",
        )
        self.pipeline.connect(
            "dap_retriever.dap_data",
            "dap_formatter.dap_data",
        )

        # Frontend Encounter Data (for UI display)
        self.pipeline.add_component(
            "frontend_encounter_retriever", FrontendEncounterRetrieverNode()
        )
        self.pipeline.add_component(
            "frontend_encounter_formatter", FrontendEncounterFormatterNode()
        )

        # Connect Stage 1 enc_id to Frontend Encounter
        self.pipeline.connect(
            "encounter_retriever.enc_id", "frontend_encounter_retriever.enc_id"
        )
        self.pipeline.connect(
            "frontend_encounter_retriever.frontend_encounter_data",
            "frontend_encounter_formatter.frontend_encounter_data",
        )

        # ====================================================================
        # STAGE 7: 837 Reconstruction
        # ====================================================================
        # X837ReconstructorNode: Recreate original 837 claim file format
        self.pipeline.add_component("x837_reconstructor", X837ReconstructorNode())

        # Connect Stage 2 loop data to 837 reconstructor
        self.pipeline.connect(
            "loop_2300_2000a_retriever.loop_2300_2000a",
            "x837_reconstructor.loop_2300_2000a",
        )
        self.pipeline.connect(
            "loop_2400_retriever.loop_2400",
            "x837_reconstructor.loop_2400",
        )
        self.pipeline.connect(
            "loop_2000b_retriever.loop_2000b",
            "x837_reconstructor.loop_2000b",
        )

        # ====================================================================
        # STAGE 8: Final JSON Assembly
        # ====================================================================
        # MasterSchemaAssemblerNode: Combine all data streams into
        # complete JSON payload (claim + clinical + frontend + 837)
        self.pipeline.add_component(
            "master_schema_assembler", MasterSchemaAssemblerNode()
        )

        # Connect IDs from Stage 1
        self.pipeline.connect(
            "encounter_retriever.enc_id",
            "master_schema_assembler.encounter_id",
        )

        # Connect enriched claim object from Stage 4
        self.pipeline.connect(
            "dx_code_enricher.enriched_claim_object",
            "master_schema_assembler.claim_object",
        )

        # Connect clinical data from Stage 6 formatters
        self.pipeline.connect(
            "dap_formatter.dap_data",
            "master_schema_assembler.dap",
        )
        self.pipeline.connect(
            "physical_exam_formatter.physical_exam_history",
            "master_schema_assembler.phys_ex",
        )
        self.pipeline.connect(
            "hopi_formatter.hopi_history",
            "master_schema_assembler.hopi",
        )
        self.pipeline.connect(
            "orders_formatter.orders_history",
            "master_schema_assembler.orders",
        )

        # Connect 837 reconstruction from Stage 7
        self.pipeline.connect(
            "x837_reconstructor.original_837",
            "master_schema_assembler.original_837",
        )
        self.pipeline.connect(
            "x837_reconstructor.loop2000s",
            "master_schema_assembler.loop2000s",
        )

        # Connect frontend encounter from Stage 6
        self.pipeline.connect(
            "frontend_encounter_formatter.patient_encounter",
            "master_schema_assembler.patient_encounter",
        )

        # ====================================================================
        # STAGE 9: Elasticsearch Persistence
        # ====================================================================
        # ElasticsearchPusherNode: Index master schema document to Elasticsearch
        self.pipeline.add_component("elasticsearch_pusher", ElasticsearchPusherNode())

        # Connect Stage 8 JSON output to Elasticsearch pusher
        self.pipeline.connect(
            "master_schema_assembler.result",
            "elasticsearch_pusher.master_schema_json",
        )

        # ====================================================================
        # STAGE 10: Output Formatting
        # ====================================================================

        self.pipeline.add_component("output_formatter", OutputFormatterNode())

        self.pipeline.connect(
            "dx_code_enricher.enriched_claim_object", "output_formatter.claim_object"
        )
        self.pipeline.connect(
            "elasticsearch_pusher.save_result", "output_formatter.elastic_write_result"
        )

    async def run_async(
        self,
        claim_id: str,
        trans_id: str,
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
            data={
                "encounter_retriever": {
                    "claim_id": claim_id,
                    "connection_id": connection_id,
                    "org_id": org_id,
                },
                "trans_detail_retriever": {
                    "trans_id": trans_id,
                    "connection_id": connection_id,
                },
                "adjustments_retriever": {
                    "trans_id": trans_id,
                    "connection_id": connection_id,
                },
                "loop_2300_2000a_retriever": {
                    "claim_id": claim_id,
                    "connection_id": connection_id,
                },
                "loop_2400_retriever": {
                    "claim_id": claim_id,
                    "connection_id": connection_id,
                },
                "loop_2000b_retriever": {
                    "claim_id": claim_id,
                    "connection_id": connection_id,
                },
                # Stage 5 & 6 components that receive some params from upstream
                # but still need connection_id from initial input
                "encounter_timestamp_retriever": {
                    "connection_id": connection_id,
                },
                "physical_exam_retriever": {
                    "connection_id": connection_id,
                },
                "dap_retriever": {
                    "connection_id": connection_id,
                },
                "orders_retriever": {
                    "connection_id": connection_id,
                },
                "hopi_retriever": {
                    "connection_id": connection_id,
                },
                "frontend_encounter_retriever": {
                    "connection_id": connection_id,
                },
                "master_schema_assembler": {
                    "claim_id": claim_id,
                    "trans_id": trans_id,
                    "org_id": org_id,
                },
            },
            include_outputs_from=include_outputs_from,
        )

        mapped = self._map_explicit_outputs(pipeline_outputs, self.output_mapping)
        # Drop the full outputs dict so the GC can reclaim all intermediate
        # retriever / formatter payloads (clinical data, financial loops,
        # 837 reconstruction, etc.) that are still alive only through this
        # reference.
        del pipeline_outputs
        return mapped

    def run(
        self,
        claim_id: str,
        trans_id: str,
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
