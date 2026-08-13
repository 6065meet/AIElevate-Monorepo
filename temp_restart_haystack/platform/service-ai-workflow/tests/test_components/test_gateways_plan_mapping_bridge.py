"""Tests for PlanMappingBridgeNode."""

import asyncio
from unittest.mock import AsyncMock, patch

import pytest

from app.models.plan_mapping import MappingResult
from app.pipelines.master_schema.bridges import PlanMappingBridgeNode

# get_pipeline is lazily imported inside run_async; patch at the registry level.
_REGISTRY_PATCH = "app.pipelines.registry.get_pipeline"


def _make_row(**kwargs) -> dict:
    """Build a minimal loop_2000b row."""
    defaults = {
        "claim_payer_name": None,
        "payer_alias_name": None,
        "payer_nbr": None,
    }
    defaults.update(kwargs)
    return defaults


class TestPlanMappingBridgeNode:
    """Tests for PlanMappingBridgeNode async component."""

    def test_empty_loop_2000b_returns_no_match(self):
        """Empty loop_2000b list should immediately return NO_MATCH."""
        node = PlanMappingBridgeNode()
        result = asyncio.run(node.run_async(loop_2000b=[]))

        mapping = result["plan_mapping_result"]
        assert mapping.status == "NO_MATCH"
        assert mapping.raw_plan_name == ""

    def test_row_with_no_payer_names_returns_no_match(self):
        """Row with all payer name fields empty should return NO_MATCH."""
        node = PlanMappingBridgeNode()
        result = asyncio.run(node.run_async(loop_2000b=[_make_row()]))

        mapping = result["plan_mapping_result"]
        assert mapping.status == "NO_MATCH"

    def test_claim_payer_name_is_first_priority(self):
        """claim_payer_name should take precedence over payer_alias_name."""
        expected = MappingResult(
            plan_id="p1",
            plan_name="Aetna",
            score=0.95,
            status="SUCCESS",
            raw_plan_name="Aetna Medicare",
        )
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(return_value=expected)

        with patch(
            _REGISTRY_PATCH,
            new=AsyncMock(return_value=mock_pipeline),
        ):
            node = PlanMappingBridgeNode()
            result = asyncio.run(
                node.run_async(
                    loop_2000b=[
                        _make_row(
                            claim_payer_name="Aetna Medicare",
                            payer_alias_name="AetnaMed",
                        )
                    ]
                )
            )

        call_kwargs = mock_pipeline.run.call_args[1]
        assert call_kwargs["raw_plan_name"] == "Aetna Medicare"
        assert result["plan_mapping_result"].plan_id == "p1"

    def test_payer_alias_name_is_fallback_when_claim_name_absent(self):
        """payer_alias_name should be used when claim_payer_name is absent."""
        expected = MappingResult(
            plan_id="p2",
            plan_name="BCBS",
            score=0.88,
            status="SUCCESS",
            raw_plan_name="Blue Cross Blue Shield",
        )
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(return_value=expected)

        with patch(
            _REGISTRY_PATCH,
            new=AsyncMock(return_value=mock_pipeline),
        ):
            node = PlanMappingBridgeNode()
            asyncio.run(
                node.run_async(
                    loop_2000b=[
                        _make_row(
                            claim_payer_name=None,
                            payer_alias_name="Blue Cross Blue Shield",
                        )
                    ]
                )
            )

        call_kwargs = mock_pipeline.run.call_args[1]
        assert call_kwargs["raw_plan_name"] == "Blue Cross Blue Shield"

    def test_payer_number_id_passed_when_present(self):
        """payer_nbr field should be forwarded as payer_number_id to the pipeline."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(
            return_value=MappingResult(status="SUCCESS", score=0.9)
        )

        with patch(
            _REGISTRY_PATCH,
            new=AsyncMock(return_value=mock_pipeline),
        ):
            node = PlanMappingBridgeNode()
            asyncio.run(
                node.run_async(
                    loop_2000b=[_make_row(claim_payer_name="Cigna", payer_nbr="PN777")]
                )
            )

        call_kwargs = mock_pipeline.run.call_args[1]
        assert call_kwargs["payer_number_id"] == "PN777"

    def test_payer_number_id_is_none_when_absent(self):
        """payer_number_id should be None when payer_nbr is not in the row."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(
            return_value=MappingResult(status="SUCCESS", score=0.9)
        )

        with patch(
            _REGISTRY_PATCH,
            new=AsyncMock(return_value=mock_pipeline),
        ):
            node = PlanMappingBridgeNode()
            asyncio.run(
                node.run_async(loop_2000b=[_make_row(claim_payer_name="Cigna")])
            )

        call_kwargs = mock_pipeline.run.call_args[1]
        assert call_kwargs["payer_number_id"] is None

    def test_pipeline_exception_returns_no_match_without_propagating(self):
        """Pipeline error should be caught and return NO_MATCH without raising."""
        with patch(
            _REGISTRY_PATCH,
            new=AsyncMock(side_effect=Exception("pipeline unavailable")),
        ):
            node = PlanMappingBridgeNode()
            result = asyncio.run(
                node.run_async(loop_2000b=[_make_row(claim_payer_name="Aetna")])
            )

        mapping = result["plan_mapping_result"]
        assert mapping.status == "NO_MATCH"
        assert mapping.raw_plan_name == "Aetna"

    def test_successful_pipeline_result_is_passed_through(self):
        """A successful MappingResult from the pipeline should be returned as-is."""
        expected = MappingResult(
            plan_id="xyz",
            plan_name="UHC Medicare Advantage",
            score=0.97,
            status="SUCCESS",
            raw_plan_name="United Health",
            cached=False,
        )
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(return_value=expected)

        with patch(
            _REGISTRY_PATCH,
            new=AsyncMock(return_value=mock_pipeline),
        ):
            node = PlanMappingBridgeNode()
            result = asyncio.run(
                node.run_async(loop_2000b=[_make_row(claim_payer_name="United Health")])
            )

        mapping = result["plan_mapping_result"]
        assert mapping is expected
        assert mapping.status == "SUCCESS"
        assert mapping.plan_id == "xyz"

    def test_whitespace_only_payer_name_treated_as_empty(self):
        """Whitespace-only payer names should be treated as absent (NO_MATCH)."""
        node = PlanMappingBridgeNode()
        result = asyncio.run(
            node.run_async(
                loop_2000b=[_make_row(claim_payer_name="   ", payer_alias_name="  ")]
            )
        )

        assert result["plan_mapping_result"].status == "NO_MATCH"

    def test_run_raises_not_implemented(self):
        """Synchronous run() must raise NotImplementedError."""
        node = PlanMappingBridgeNode()
        with pytest.raises(NotImplementedError):
            node.run(loop_2000b=[])
