"""Tests for master schema processor pipeline."""

import asyncio
import importlib
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.pipelines.clinical_notes import ClinicalNoteMetadataRetrieverNode
from app.pipelines.master_schema.gateways import (
    AdjustmentsRetrieverNode,
    DAPRetrieverNode,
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
from app.pipelines.master_schema.processors.runtime import build_run_inputs
from app.utils.schema_query_builder import SchemaQueryBuilder
from app.utils.source_lookup_cache import SourceLookupCache

# Import from module with hyphen in name
master_schema_module = importlib.import_module(
    "app.pipelines.master_schema.processors.master_schema"
)
MasterSchemaProcessor = master_schema_module.MasterSchemaProcessor


def _safe_schema_gateway_init(self, data_client=None):
    """Test-local init that avoids Haystack/super() constructor issues."""
    self.data_client = data_client or MagicMock()
    self.query_builder = SchemaQueryBuilder()


class TestMasterSchemaProcessor:
    """Test MasterSchemaProcessor pipeline orchestration."""

    @pytest.fixture(autouse=True)
    def _patch_schema_gateway_constructors(self, monkeypatch):
        """Patch schema-aware constructors used while building the pipeline."""
        for node_cls in [
            AdjustmentsRetrieverNode,
            ClinicalNoteMetadataRetrieverNode,
            DAPRetrieverNode,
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
        ]:
            monkeypatch.setattr(node_cls, "__init__", _safe_schema_gateway_init)

    def test_initialization_creates_pipeline(self):
        """Test that processor initializes with a pipeline."""
        processor = MasterSchemaProcessor()
        assert processor.pipeline is not None

    def test_pipeline_has_all_stage_1_components(self):
        """Test Stage 1 (Encounter Retrieval) components are added."""
        processor = MasterSchemaProcessor()
        components = processor.pipeline.graph.nodes

        assert "encounter_retriever" in components

    def test_pipeline_has_all_stage_2_components(self):
        """Test Stage 2 (Financial Data) components are added."""
        processor = MasterSchemaProcessor()
        components = processor.pipeline.graph.nodes

        # All parallel financial data retrievers
        assert "trans_detail_retriever" in components
        assert "adjustments_retriever" in components
        assert "loop_2300_2000a_retriever" in components
        assert "loop_2400_retriever" in components
        assert "loop_2000b_retriever" in components

    def test_pipeline_has_all_stage_3_components(self):
        """Test Stage 3 (Claim Formation) components are added."""
        processor = MasterSchemaProcessor()
        components = processor.pipeline.graph.nodes

        assert "claim_formatter" in components

    def test_pipeline_has_all_stage_4_components(self):
        """Test Stage 4 (Diagnosis Code Enrichment) components are added."""
        processor = MasterSchemaProcessor()
        components = processor.pipeline.graph.nodes

        assert "dx_code_extractor" in components
        assert "dx_code_retriever" in components
        assert "dx_code_enricher" in components

    def test_pipeline_has_all_stage_5_components(self):
        """Test Stage 5 (Encounter Timestamp) components are added."""
        processor = MasterSchemaProcessor()
        components = processor.pipeline.graph.nodes

        assert "encounter_timestamp_retriever" in components
        assert "encounter_timestamp_formatter" in components

    def test_pipeline_has_all_stage_6_components(self):
        """Test Stage 6 (Clinical Data) components are added."""
        processor = MasterSchemaProcessor()
        components = processor.pipeline.graph.nodes

        # All parallel clinical data retrievers and formatters
        assert "physical_exam_retriever" in components
        assert "physical_exam_formatter" in components
        assert "hopi_retriever" in components
        assert "hopi_formatter" in components
        assert "orders_retriever" in components
        assert "orders_formatter" in components
        assert "dap_retriever" in components
        assert "dap_formatter" in components
        assert "frontend_encounter_retriever" in components
        assert "frontend_encounter_formatter" in components
        # Clinical note sub-pipeline (SQL metadata + SMB content + PDF extraction)
        assert "clinical_note_metadata_retriever" in components
        assert "clinical_note_content_retriever" in components
        assert "clinical_note_text_extractor" in components

    def test_pipeline_has_all_stage_7_components(self):
        """Test Stage 7 (837 Reconstruction) components are added."""
        processor = MasterSchemaProcessor()
        components = processor.pipeline.graph.nodes

        assert "x837_reconstructor" in components

    def test_pipeline_has_all_stage_8_components(self):
        """Test Stage 8 (Final Assembly) components are added."""
        processor = MasterSchemaProcessor()
        components = processor.pipeline.graph.nodes

        assert "master_schema_assembler" in components

    def test_pipeline_has_all_stage_9_components(self):
        """Test Stage 9 (Elasticsearch) components are added."""
        processor = MasterSchemaProcessor()
        components = processor.pipeline.graph.nodes

        assert "elasticsearch_pusher" in components

    def test_stage_2_to_stage_3_connections(self):
        """Test that Stage 2 financial data flows to Stage 3 formatter."""
        processor = MasterSchemaProcessor()
        edges = processor.pipeline.graph.edges

        # Verify all financial data components connect to claim_formatter
        expected_connections = [
            ("trans_detail_retriever", "claim_formatter"),
            ("adjustments_retriever", "claim_formatter"),
            ("loop_2300_2000a_retriever", "claim_formatter"),
            ("loop_2000b_retriever", "claim_formatter"),
            ("loop_2400_retriever", "claim_formatter"),
        ]

        for source, target in expected_connections:
            assert any(edge[0] == source and edge[1] == target for edge in edges), (
                f"Missing connection: {source} -> {target}"
            )

    def test_stage_3_to_stage_4_connections(self):
        """Test that Stage 3 claim object flows to Stage 4 diagnosis enrichment."""
        processor = MasterSchemaProcessor()
        edges = processor.pipeline.graph.edges

        # Verify diagnosis enrichment flow
        expected_connections = [
            ("claim_formatter", "dx_code_extractor"),
            ("dx_code_extractor", "dx_code_retriever"),
            ("dx_code_retriever", "dx_code_enricher"),
            ("claim_formatter", "dx_code_enricher"),  # claim_object also goes direct
        ]

        for source, target in expected_connections:
            assert any(edge[0] == source and edge[1] == target for edge in edges), (
                f"Missing connection: {source} -> {target}"
            )

    def test_stage_1_to_stage_5_connections(self):
        """Test that Stage 1 enc_id flows to Stage 5 timestamp retrieval."""
        processor = MasterSchemaProcessor()
        edges = processor.pipeline.graph.edges

        expected_connections = [
            ("encounter_retriever", "encounter_timestamp_retriever"),
            ("encounter_timestamp_retriever", "encounter_timestamp_formatter"),
        ]

        for source, target in expected_connections:
            assert any(edge[0] == source and edge[1] == target for edge in edges), (
                f"Missing connection: {source} -> {target}"
            )

    def test_stage_5_to_stage_6_clinical_data_connections(self):
        """Test that Stage 5 timestamp flows to Stage 6 clinical retrievers."""
        processor = MasterSchemaProcessor()
        edges = processor.pipeline.graph.edges

        # All clinical retrievers should receive timestamp from formatter
        clinical_retrievers = [
            "physical_exam_retriever",
            "hopi_retriever",
            "orders_retriever",
            "dap_retriever",
        ]

        for retriever in clinical_retrievers:
            assert any(
                edge[0] == "encounter_timestamp_formatter" and edge[1] == retriever
                for edge in edges
            ), f"Missing timestamp connection to {retriever}"

    def test_stage_1_to_stage_6_person_id_connections(self):
        """Test that Stage 1 person_id flows to Stage 6 clinical retrievers."""
        processor = MasterSchemaProcessor()
        edges = processor.pipeline.graph.edges

        # All clinical retrievers should receive person_id from encounter_retriever
        clinical_retrievers = [
            "physical_exam_retriever",
            "hopi_retriever",
            "orders_retriever",
            "dap_retriever",
        ]

        for retriever in clinical_retrievers:
            assert any(
                edge[0] == "encounter_retriever" and edge[1] == retriever
                for edge in edges
            ), f"Missing person_id connection to {retriever}"

    def test_stage_6_retriever_to_formatter_connections(self):
        """Test that Stage 6 retrievers connect to their formatters."""
        processor = MasterSchemaProcessor()
        edges = processor.pipeline.graph.edges

        expected_connections = [
            ("physical_exam_retriever", "physical_exam_formatter"),
            ("hopi_retriever", "hopi_formatter"),
            ("orders_retriever", "orders_formatter"),
            ("dap_retriever", "dap_formatter"),
            ("frontend_encounter_retriever", "frontend_encounter_formatter"),
        ]

        for source, target in expected_connections:
            assert any(edge[0] == source and edge[1] == target for edge in edges), (
                f"Missing connection: {source} -> {target}"
            )

    def test_stage_2_to_stage_7_connections(self):
        """Test that Stage 2 loop data flows to Stage 7 837 reconstructor."""
        processor = MasterSchemaProcessor()
        edges = processor.pipeline.graph.edges

        expected_connections = [
            ("loop_2300_2000a_retriever", "x837_reconstructor"),
            ("loop_2400_retriever", "x837_reconstructor"),
            ("loop_2000b_retriever", "x837_reconstructor"),
        ]

        for source, target in expected_connections:
            assert any(edge[0] == source and edge[1] == target for edge in edges), (
                f"Missing connection: {source} -> {target}"
            )

    def test_stage_8_assembler_receives_all_inputs(self):
        """Test that Stage 8 assembler receives inputs from all prior stages."""
        processor = MasterSchemaProcessor()
        edges = processor.pipeline.graph.edges

        # Assembler should receive data from multiple sources
        expected_sources = [
            "encounter_retriever",  # encounter_id
            "dx_code_enricher",  # enriched claim_object
            "dap_formatter",  # dap
            "physical_exam_formatter",  # phys_ex
            "hopi_formatter",  # hopi
            "orders_formatter",  # orders
            "x837_reconstructor",  # original_837 and loop2000s
            "frontend_encounter_formatter",  # patient_encounter
            "clinical_note_text_extractor",  # clinical_notes
        ]

        for source in expected_sources:
            assert any(
                edge[0] == source and edge[1] == "master_schema_assembler"
                for edge in edges
            ), f"Missing connection: {source} -> master_schema_assembler"

    def test_stage_8_to_stage_9_connection(self):
        """Test that Stage 8 assembler flows to Stage 9 Elasticsearch pusher."""
        processor = MasterSchemaProcessor()
        edges = processor.pipeline.graph.edges

        assert any(
            edge[0] == "master_schema_assembler" and edge[1] == "elasticsearch_pusher"
            for edge in edges
        ), "Missing connection: master_schema_assembler -> elasticsearch_pusher"

    def test_run_async_inputs_include_all_required_params(self):
        """Test that run_async method signature includes all required params."""
        processor = MasterSchemaProcessor()

        # Verify the method exists and has correct signature
        assert hasattr(processor, "run_async")
        import inspect

        sig = inspect.signature(processor.run_async)
        params = list(sig.parameters.keys())

        # Check required parameters
        assert "claim_id" in params
        assert "trans_id" in params
        assert "connection_id" in params
        assert "org_id" in params

    def test_run_sync_wrapper_exists(self):
        """Test that sync wrapper run method exists."""
        processor = MasterSchemaProcessor()
        assert hasattr(processor, "run")

        import inspect

        sig = inspect.signature(processor.run)
        params = list(sig.parameters.keys())

        # Should have same params as async version
        assert "claim_id" in params
        assert "trans_id" in params
        assert "connection_id" in params
        assert "org_id" in params

    def test_pipeline_has_correct_component_count(self):
        """Test that pipeline has all expected components (no duplicates)."""
        processor = MasterSchemaProcessor()
        components = list(processor.pipeline.graph.nodes)

        # Count expected components:
        # Stage 1: 1 (encounter_retriever)
        # Stage 2: 5 (trans_detail, adjustments, loop_2300_2000a, loop_2400, loop_2000b)
        # Stage 2B: 1 (plan_mapping_bridge)
        # Stage 3: 1 (claim_formatter)
        # Stage 4: 3 (dx_code_extractor, dx_code_retriever, dx_code_enricher)
        # Stage 4B: 1 (policy_enrichment)
        # Stage 5: 2 (encounter_timestamp_retriever, encounter_timestamp_formatter)
        # Stage 6: 13 (5 retrievers + 5 formatters + 3 clinical note nodes)
        # Stage 7: 1 (x837_reconstructor)
        # Stage 8: 1 (master_schema_assembler)
        # Stage 9: 1 (elasticsearch_pusher)
        # Stage 10: 1 (output_formatter)
        # Total: 31 components

        assert len(components) == 31, f"Expected 31 components, got {len(components)}"

    def test_pipeline_connections_are_valid(self):
        """Test that all pipeline connections reference valid components."""
        processor = MasterSchemaProcessor()
        components = set(processor.pipeline.graph.nodes)
        edges = processor.pipeline.graph.edges

        # Verify all edges connect valid components
        for edge in edges:
            # Edge might be (source, target) or (source, target, data)
            source = edge[0]
            target = edge[1]
            assert source in components, (
                f"Edge references non-existent source: {source}"
            )
            assert target in components, (
                f"Edge references non-existent target: {target}"
            )

    def test_no_circular_dependencies(self):
        """Test that pipeline graph has no circular dependencies."""
        processor = MasterSchemaProcessor()
        graph = processor.pipeline.graph

        # Simple cycle detection: check if any node can reach itself
        # This is a basic test - Haystack should handle this, but good to verify
        from collections import deque

        def has_path(start: str, end: str) -> bool:
            """Check if there's a path from start to end node."""
            if start == end:
                return True

            visited = set()
            queue = deque([start])

            while queue:
                node = queue.popleft()
                if node in visited:
                    continue
                visited.add(node)

                # Get all neighbors
                neighbors = [edge[1] for edge in graph.edges if edge[0] == node]
                for neighbor in neighbors:
                    if neighbor == end:
                        return True
                    queue.append(neighbor)

            return False

        # Check each node doesn't have a path to itself
        for node in graph.nodes:
            # Get neighbors
            neighbors = [edge[1] for edge in graph.edges if edge[0] == node]
            for neighbor in neighbors:
                assert not has_path(neighbor, node), (
                    f"Circular dependency detected: "
                    f"{node} -> {neighbor} -> ... -> {node}"
                )

    def test_parallel_stages_have_no_interdependencies(self):
        """Test that parallel components don't depend on each other."""
        processor = MasterSchemaProcessor()
        edges = processor.pipeline.graph.edges

        # Stage 2 parallel financial retrievers should not connect to each other
        stage2_components = [
            "trans_detail_retriever",
            "adjustments_retriever",
            "loop_2300_2000a_retriever",
            "loop_2400_retriever",
            "loop_2000b_retriever",
        ]

        for source in stage2_components:
            for target in stage2_components:
                if source != target:
                    assert not any(
                        edge[0] == source and edge[1] == target for edge in edges
                    ), f"Parallel components should not connect: {source} -> {target}"

    def test_run_async_routes_inputs_and_maps_outputs(self):
        """Test run_async forwards inputs and requests explicit outputs."""
        processor = MasterSchemaProcessor()
        processor.pipeline.run_async = AsyncMock(
            return_value={
                "output_formatter": {
                    "claim_id": "CLM-1",
                    "elastic_write_result": {"result": "created"},
                },
                "elasticsearch_pusher": {"master_schema_json": "{}"},
            }
        )
        processor._map_explicit_outputs = MagicMock(return_value={"claim_id": "CLM-1"})

        result = asyncio.run(
            processor.run_async(
                claim_id="CLM-1",
                trans_id="TRANS-1",
                connection_id="CONN-1",
                org_id="ORG-1",
            )
        )

        assert result == {"claim_id": "CLM-1"}
        processor.pipeline.run_async.assert_awaited_once()
        kwargs = processor.pipeline.run_async.call_args.kwargs
        assert kwargs["include_outputs_from"] == {
            "output_formatter",
            "elasticsearch_pusher",
        }
        assert kwargs["data"]["encounter_retriever"]["claim_id"] == "CLM-1"
        assert kwargs["data"]["trans_detail_retriever"]["trans_id"] == "TRANS-1"
        processor._map_explicit_outputs.assert_called_once()

    def test_run_async_falls_back_to_input_claim_id_when_output_missing(self):
        """Use the queued claim ID when source claim data lacks claimIdNumber."""
        processor = MasterSchemaProcessor()
        processor.pipeline.run_async = AsyncMock(
            return_value={
                "output_formatter": {
                    "claim_id": None,
                    "elastic_write_result": {"result": "created"},
                },
                "elasticsearch_pusher": {"master_schema_json": "{}"},
            }
        )
        processor._map_explicit_outputs = MagicMock(return_value={"claim_id": None})

        result = asyncio.run(
            processor.run_async(
                claim_id="CLM-1",
                trans_id="TRANS-1",
                connection_id="CONN-1",
                org_id="ORG-1",
            )
        )

        assert result["claim_id"] == "CLM-1"

    def test_build_run_inputs_shares_one_source_cache_across_retrievers(self):
        """Test source-aware retrievers share one per-run lookup cache."""
        inputs = build_run_inputs(
            claim_id="CLM-1",
            trans_id="TRANS-1",
            connection_id="CONN-1",
            org_id="ORG-1",
        )
        source_cache = inputs["encounter_retriever"]["source_cache"]
        source_aware_components = [
            "encounter_retriever",
            "trans_detail_retriever",
            "adjustments_retriever",
            "loop_2300_2000a_retriever",
            "loop_2400_retriever",
            "loop_2000b_retriever",
            "encounter_timestamp_retriever",
            "physical_exam_retriever",
            "dap_retriever",
            "orders_retriever",
            "hopi_retriever",
            "frontend_encounter_retriever",
            "clinical_note_metadata_retriever",
        ]

        assert isinstance(source_cache, SourceLookupCache)
        for component_name in source_aware_components:
            assert inputs[component_name]["source_cache"] is source_cache
        assert "source_cache" not in inputs["clinical_note_content_retriever"]
