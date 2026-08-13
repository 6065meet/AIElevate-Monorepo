"""Master schema processor pipeline assembly helpers.

These helpers keep the stage-by-stage Haystack wiring out of the public
`MasterSchemaProcessor` facade. Each function owns a coherent slice of the
workflow graph so the processor class can stay focused on orchestration and
runtime execution.
"""

from haystack import AsyncPipeline

from app.components.formatters.policy_enrichment import PolicyEnrichmentNode
from app.pipelines.clinical_notes import (
    ClinicalNoteContentRetrieverNode,
    ClinicalNoteMetadataRetrieverNode,
    ClinicalNoteTextExtractorNode,
)
from app.pipelines.master_schema.bridges import PlanMappingBridgeNode
from app.pipelines.master_schema.formatters import (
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
from app.pipelines.master_schema.gateways import (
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

OUTPUT_MAPPING = {
    "output_formatter.claim_id": "claim_id",
    "output_formatter.elastic_write_result": "elastic_write_result",
    "elasticsearch_pusher.master_schema_json": "master_schema_json",
}


def build_master_schema_pipeline() -> AsyncPipeline:
    """Construct the internal Haystack pipeline for master schema generation."""
    pipeline = AsyncPipeline()
    _configure_financial_and_policy_stages(pipeline)
    _configure_clinical_stages(pipeline)
    _configure_output_stages(pipeline)
    return pipeline


def _configure_financial_and_policy_stages(pipeline: AsyncPipeline) -> None:
    """Add encounter, remittance, plan-mapping, and diagnosis stages."""
    pipeline.add_component("encounter_retriever", EncounterRetrieverNode())
    pipeline.add_component("trans_detail_retriever", TransDetailRetrieverNode())
    pipeline.add_component("adjustments_retriever", AdjustmentsRetrieverNode())
    pipeline.add_component("loop_2300_2000a_retriever", Loop2300And2000ARetrieverNode())
    pipeline.add_component("loop_2400_retriever", Loop2400RetrieverNode())
    pipeline.add_component("loop_2000b_retriever", Loop2000BRetrieverNode())
    pipeline.add_component("plan_mapping_bridge", PlanMappingBridgeNode())
    pipeline.connect(
        "loop_2000b_retriever.loop_2000b",
        "plan_mapping_bridge.loop_2000b",
    )

    pipeline.add_component("claim_formatter", ClaimFormatterNode())
    pipeline.connect(
        "trans_detail_retriever.trans_detail",
        "claim_formatter.trans_detail",
    )
    pipeline.connect("adjustments_retriever.adjustments", "claim_formatter.adjustments")
    pipeline.connect(
        "loop_2300_2000a_retriever.loop_2300_2000a",
        "claim_formatter.loop_2300_2000a",
    )
    pipeline.connect("loop_2000b_retriever.loop_2000b", "claim_formatter.loop_2000b")
    pipeline.connect("loop_2400_retriever.loop_2400", "claim_formatter.loop_2400")

    pipeline.add_component("dx_code_extractor", DiagnosisCodeExtractorNode())
    pipeline.add_component("dx_code_retriever", DiagnosisCodeRetrieverNode())
    pipeline.add_component("dx_code_enricher", DiagnosisCodeEnricherNode())
    pipeline.connect("claim_formatter.claim_object", "dx_code_extractor.claim_object")
    pipeline.connect("dx_code_extractor.dx_codes", "dx_code_retriever.dx_codes")
    pipeline.connect("dx_code_retriever.es_response", "dx_code_enricher.es_response")
    pipeline.connect("claim_formatter.claim_object", "dx_code_enricher.claim_object")

    pipeline.add_component("policy_enrichment", PolicyEnrichmentNode())
    pipeline.connect(
        "dx_code_enricher.enriched_claim_object",
        "policy_enrichment.claim_object",
    )
    pipeline.connect(
        "plan_mapping_bridge.plan_mapping_result",
        "policy_enrichment.plan_mapping_result",
    )


def _configure_clinical_stages(pipeline: AsyncPipeline) -> None:
    """Add encounter-timestamp, clinical retrieval, and 837 reconstruction stages."""
    pipeline.add_component(
        "encounter_timestamp_retriever",
        EncounterTimestampRetrieverNode(),
    )
    pipeline.add_component(
        "encounter_timestamp_formatter",
        EncounterTimestampFormatterNode(),
    )
    pipeline.connect(
        "encounter_retriever.enc_id",
        "encounter_timestamp_retriever.enc_id",
    )
    pipeline.connect(
        "encounter_timestamp_retriever.timestamp_data",
        "encounter_timestamp_formatter.timestamp_data",
    )

    pipeline.add_component("physical_exam_retriever", PhysicalExamRetrieverNode())
    pipeline.add_component("physical_exam_formatter", PhysicalExamFormatterNode())
    pipeline.connect(
        "encounter_retriever.person_id",
        "physical_exam_retriever.person_id",
    )
    pipeline.connect(
        "encounter_timestamp_formatter.encounter_timestamp",
        "physical_exam_retriever.encounter_timestamp",
    )
    pipeline.connect(
        "physical_exam_retriever.physical_exam_data",
        "physical_exam_formatter.physical_exam_data",
    )

    pipeline.add_component("hopi_retriever", HOPIRetrieverNode())
    pipeline.add_component("hopi_formatter", HOPIFormatterNode())
    pipeline.connect("encounter_retriever.person_id", "hopi_retriever.person_id")
    pipeline.connect(
        "encounter_timestamp_formatter.encounter_timestamp",
        "hopi_retriever.encounter_timestamp",
    )
    pipeline.connect("hopi_retriever.hopi_data", "hopi_formatter.hopi_data")

    pipeline.add_component("orders_retriever", OrdersRetrieverNode())
    pipeline.add_component("orders_formatter", OrdersFormatterNode())
    pipeline.connect("encounter_retriever.person_id", "orders_retriever.person_id")
    pipeline.connect(
        "encounter_timestamp_formatter.encounter_timestamp",
        "orders_retriever.encounter_timestamp",
    )
    pipeline.connect("orders_retriever.orders_data", "orders_formatter.orders_data")

    pipeline.add_component("dap_retriever", DAPRetrieverNode())
    pipeline.add_component("dap_formatter", DAPFormatterNode())
    pipeline.connect("encounter_retriever.person_id", "dap_retriever.person_id")
    pipeline.connect(
        "encounter_timestamp_formatter.encounter_timestamp",
        "dap_retriever.encounter_timestamp",
    )
    pipeline.connect("dap_retriever.dap_data", "dap_formatter.dap_data")

    pipeline.add_component(
        "frontend_encounter_retriever",
        FrontendEncounterRetrieverNode(),
    )
    pipeline.add_component(
        "frontend_encounter_formatter",
        FrontendEncounterFormatterNode(),
    )
    pipeline.connect(
        "encounter_retriever.enc_id",
        "frontend_encounter_retriever.enc_id",
    )
    pipeline.connect(
        "frontend_encounter_retriever.frontend_encounter_data",
        "frontend_encounter_formatter.frontend_encounter_data",
    )

    pipeline.add_component("x837_reconstructor", X837ReconstructorNode())
    pipeline.connect(
        "loop_2300_2000a_retriever.loop_2300_2000a",
        "x837_reconstructor.loop_2300_2000a",
    )
    pipeline.connect("loop_2400_retriever.loop_2400", "x837_reconstructor.loop_2400")
    pipeline.connect("loop_2000b_retriever.loop_2000b", "x837_reconstructor.loop_2000b")

    # Clinical note retrieval: SQL metadata → SMB content → PDF text extraction
    pipeline.add_component(
        "clinical_note_metadata_retriever", ClinicalNoteMetadataRetrieverNode()
    )
    pipeline.add_component(
        "clinical_note_content_retriever", ClinicalNoteContentRetrieverNode()
    )
    pipeline.add_component(
        "clinical_note_text_extractor", ClinicalNoteTextExtractorNode()
    )

    pipeline.connect(
        "encounter_retriever.enc_id", "clinical_note_metadata_retriever.enc_id"
    )
    pipeline.connect(
        "clinical_note_metadata_retriever.image_records",
        "clinical_note_content_retriever.image_records",
    )
    pipeline.connect(
        "encounter_retriever.enc_id", "clinical_note_content_retriever.enc_id"
    )
    pipeline.connect(
        "clinical_note_content_retriever.clinical_notes",
        "clinical_note_text_extractor.clinical_notes",
    )


def _configure_output_stages(pipeline: AsyncPipeline) -> None:
    """Add final assembly, persistence, and output formatting stages."""
    pipeline.add_component("master_schema_assembler", MasterSchemaAssemblerNode())
    pipeline.connect(
        "encounter_retriever.enc_id",
        "master_schema_assembler.encounter_id",
    )
    pipeline.connect(
        "dx_code_enricher.enriched_claim_object",
        "master_schema_assembler.claim_object",
    )
    pipeline.connect("dap_formatter.dap_data", "master_schema_assembler.dap")
    pipeline.connect(
        "physical_exam_formatter.physical_exam_history",
        "master_schema_assembler.phys_ex",
    )
    pipeline.connect("hopi_formatter.hopi_history", "master_schema_assembler.hopi")
    pipeline.connect(
        "orders_formatter.orders_history",
        "master_schema_assembler.orders",
    )
    pipeline.connect(
        "x837_reconstructor.original_837",
        "master_schema_assembler.original_837",
    )
    pipeline.connect(
        "x837_reconstructor.loop2000s",
        "master_schema_assembler.loop2000s",
    )
    pipeline.connect(
        "frontend_encounter_formatter.patient_encounter",
        "master_schema_assembler.patient_encounter",
    )
    pipeline.connect(
        "policy_enrichment.policy_enrichment",
        "master_schema_assembler.policy_enrichment",
    )
    pipeline.connect(
        "clinical_note_text_extractor.clinical_notes",
        "master_schema_assembler.clinical_notes",
    )

    pipeline.add_component("elasticsearch_pusher", ElasticsearchPusherNode())
    pipeline.connect(
        "master_schema_assembler.result",
        "elasticsearch_pusher.master_schema_json",
    )

    pipeline.add_component("output_formatter", OutputFormatterNode())
    pipeline.connect(
        "dx_code_enricher.enriched_claim_object",
        "output_formatter.claim_object",
    )
    pipeline.connect(
        "elasticsearch_pusher.save_result",
        "output_formatter.elastic_write_result",
    )
