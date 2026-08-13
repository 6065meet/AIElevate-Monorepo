"""Tests for policy enrichment formatter components.

Tests cover:
- PolicyPickerService scoring rubric
- select_diverse_policies() diversity selection logic
- extract_service_line_contexts() context extraction
- PolicyEnrichmentNode async component (MCP-based)
- parse_mcp_result() shared utility
"""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.components.formatters.policy_enrichment import (
    PolicyEnrichmentNode,
    PolicyPickerService,
    _empty_enrichment,
    _safe_parse_date,
    extract_service_line_contexts,
    select_diverse_policies,
)
from app.models.plan_mapping import MappingResult
from app.models.policy_enrichment import (
    PolicyEnrichmentResult,
    PolicyInfo,
    PolicyPayerInfo,
    PolicyPlanInfo,
    PolicyUpdate,
)
from app.utils.mcp import parse_mcp_result

# ============================================================================
# _safe_parse_date() tests
# ============================================================================


class TestSafeParseDate:
    """Test date parsing utility."""

    def test_iso_format(self):
        """Should parse ISO format dates."""
        result = _safe_parse_date("2024-01-15")
        assert result is not None
        assert result.year == 2024
        assert result.month == 1
        assert result.day == 15

    def test_iso_with_time(self):
        """Should parse ISO format with time component."""
        result = _safe_parse_date("2024-06-15T10:30:00")
        assert result is not None
        assert result.year == 2024

    def test_iso_with_milliseconds(self):
        """Should parse ISO format with milliseconds (strips them)."""
        result = _safe_parse_date("2024-06-15T10:30:00.123")
        assert result is not None
        assert result.year == 2024

    def test_compact_date(self):
        """Should parse YYYYMMDD format."""
        result = _safe_parse_date("20240115")
        assert result is not None
        assert result.month == 1

    def test_none_input(self):
        """Should return None for None input."""
        assert _safe_parse_date(None) is None

    def test_empty_string(self):
        """Should return None for empty string."""
        assert _safe_parse_date("") is None

    def test_invalid_string(self):
        """Should return None for unparseable string."""
        assert _safe_parse_date("not-a-date") is None


# ============================================================================
# PolicyPickerService tests
# ============================================================================


class TestPolicyPickerService:
    """Test policy scoring logic."""

    def _make_policy(self, **overrides):
        """Create a test policy dict with defaults."""
        base = {
            "id": "pol_001",
            "title": "Test Policy",
            "policy_type": "MEDICAL_POLICY",
            "hcpcs_codes": ["99213"],
            "date_effective": "2023-01-01",
            "date_expiration": "2025-12-31",
        }
        base.update(overrides)
        return base

    def _make_context(self, **overrides):
        """Create a test claim context dict with defaults."""
        base = {
            "cpt_code": "99213",
            "place_of_service": "11",
            "claim_type": "PROFESSIONAL",
            "denial_category": "COVERAGE",
            "service_date": "2024-06-15",
        }
        base.update(overrides)
        return base

    def test_exact_cpt_match_scores_50(self):
        """Exact CPT match should add +50 to score."""
        policy = self._make_policy(hcpcs_codes=["99213"])
        context = self._make_context(cpt_code="99213")
        scored = PolicyPickerService.score_policies([policy], context)
        assert len(scored) == 1
        assert "exact_cpt_match" in scored[0]["reasons"]
        # Should have at least 50 from CPT match
        assert scored[0]["score"] >= 50

    def test_cpt_range_match_scores_30(self):
        """CPT range match should add +30 to score."""
        policy = self._make_policy(
            hcpcs_codes=[],
            hcpcs_codes_unexpanded=["99200-99215"],
        )
        context = self._make_context(cpt_code="99210")
        scored = PolicyPickerService.score_policies([policy], context)
        assert len(scored) == 1
        assert "cpt_range_match" in scored[0]["reasons"]

    def test_service_date_within_range(self):
        """Service date within policy period should add +20."""
        policy = self._make_policy(
            date_effective="2023-01-01",
            date_expiration="2025-12-31",
        )
        context = self._make_context(service_date="2024-06-15")
        scored = PolicyPickerService.score_policies([policy], context)
        assert len(scored) >= 1
        assert "service_date_match" in scored[0]["reasons"]

    def test_service_date_outside_range_penalizes(self):
        """Service date outside policy period should penalize -50."""
        policy = self._make_policy(
            date_effective="2023-01-01",
            date_expiration="2023-06-30",
        )
        context = self._make_context(service_date="2024-06-15")
        scored = PolicyPickerService.score_policies([policy], context)
        # With -50 penalty, score may be below viability threshold
        if scored:
            assert "service_date_mismatch" in scored[0]["reasons"]

    def test_pos_match(self):
        """POS match should add +12."""
        policy = self._make_policy(allowed_pos=["11"])
        context = self._make_context(place_of_service="11")
        scored = PolicyPickerService.score_policies([policy], context)
        assert len(scored) >= 1
        assert "pos_match" in scored[0]["reasons"]

    def test_claim_type_match(self):
        """Claim type match should add +8."""
        policy = self._make_policy(allowed_claim_types=["PROFESSIONAL"])
        context = self._make_context(claim_type="PROFESSIONAL")
        scored = PolicyPickerService.score_policies([policy], context)
        assert len(scored) >= 1
        assert "claim_type_match" in scored[0]["reasons"]

    def test_specific_scope_bonus(self):
        """Procedure-specific scope should add +10."""
        policy = self._make_policy(scope="SPECIFIC_PROCEDURE")
        context = self._make_context()
        scored = PolicyPickerService.score_policies([policy], context)
        assert len(scored) >= 1
        assert "specific_policy_bonus" in scored[0]["reasons"]

    def test_billing_denial_billing_policy_bonus(self):
        """Billing policy for billing denial should add +12."""
        policy = self._make_policy(policy_type="PAYMENT_POLICY")
        context = self._make_context(denial_category="BILLING")
        scored = PolicyPickerService.score_policies([policy], context)
        assert len(scored) >= 1
        assert "billing_policy_bonus_for_billing_denial" in scored[0]["reasons"]

    def test_coverage_denial_medical_policy_bonus(self):
        """Medical policy for coverage denial should add +12."""
        policy = self._make_policy(policy_type="MEDICAL_POLICY")
        context = self._make_context(denial_category="COVERAGE")
        scored = PolicyPickerService.score_policies([policy], context)
        assert len(scored) >= 1
        assert "coverage_policy_bonus_for_coverage_denial" in scored[0]["reasons"]

    def test_minimum_viability_threshold(self):
        """Policies scoring below 20 should be filtered out."""
        policy = self._make_policy(
            hcpcs_codes=[],  # No CPT match
            date_effective=None,
            date_expiration=None,
        )
        context = self._make_context(
            cpt_code="99999",
            place_of_service="",
            denial_category=None,
            service_date=None,
        )
        scored = PolicyPickerService.score_policies([policy], context)
        # With no matching signals, score should be below threshold
        assert len(scored) == 0

    def test_sorted_by_score_descending(self):
        """Results should be sorted by score descending."""
        policies = [
            self._make_policy(id="low", hcpcs_codes=[]),
            self._make_policy(
                id="high",
                hcpcs_codes=["99213"],
                scope="SPECIFIC_PROCEDURE",
            ),
        ]
        context = self._make_context(cpt_code="99213")
        scored = PolicyPickerService.score_policies(policies, context)
        if len(scored) >= 2:
            assert scored[0]["score"] >= scored[1]["score"]

    def test_empty_candidates(self):
        """Empty candidate list should return empty results."""
        scored = PolicyPickerService.score_policies([], self._make_context())
        assert scored == []

    def test_non_dict_candidates_skipped(self):
        """Non-dict candidates should be skipped."""
        scored = PolicyPickerService.score_policies(
            ["not_a_dict", None, 42], self._make_context()
        )
        assert scored == []


# ============================================================================
# select_diverse_policies() tests
# ============================================================================


class TestSelectDiversePolicies:
    """Test diversity selection logic."""

    def test_empty_list(self):
        """Empty input should return empty output."""
        assert select_diverse_policies([]) == []

    def test_single_policy(self):
        """Single policy should be returned as-is."""
        policies = [{"policy_id": "1", "score": 100, "policy_object": {}}]
        result = select_diverse_policies(policies)
        assert len(result) == 1

    def test_max_three_selected(self):
        """At most 3 policies should be selected by default."""
        policies = [
            {"policy_id": str(i), "score": 100 - i, "policy_object": {}}
            for i in range(5)
        ]
        result = select_diverse_policies(policies)
        assert len(result) <= 3

    def test_diversity_medical_plus_payment(self):
        """Should select complementary types when available."""
        policies = [
            {
                "policy_id": "1",
                "score": 100,
                "policy_object": {"policy_type": "MEDICAL_POLICY"},
            },
            {
                "policy_id": "2",
                "score": 80,
                "policy_object": {"policy_type": "PAYMENT_POLICY"},
            },
            {
                "policy_id": "3",
                "score": 90,
                "policy_object": {"policy_type": "MEDICAL_POLICY"},
            },
        ]
        result = select_diverse_policies(policies)
        policy_ids = {p["policy_id"] for p in result}
        # Should include the top scorer (1) and the payment complement (2)
        assert "1" in policy_ids
        assert "2" in policy_ids

    def test_custom_max_count(self):
        """Should respect custom max_count parameter."""
        policies = [
            {"policy_id": str(i), "score": 100 - i, "policy_object": {}}
            for i in range(5)
        ]
        result = select_diverse_policies(policies, max_count=2)
        assert len(result) <= 2


# ============================================================================
# extract_service_line_contexts() tests
# ============================================================================


class TestExtractServiceLineContexts:
    """Test service line context extraction."""

    def _make_claim_object(self, service_lines=None, pos="11"):
        """Build a test claim object."""
        return {
            "claim": {
                "loop2300": {"placeOfService": pos},
                "serviceLines": service_lines or [],
            }
        }

    def test_basic_extraction(self):
        """Should extract CPT, POS, and denial category."""
        claim = self._make_claim_object(
            service_lines=[
                {
                    "submission": {
                        "procedureCode": "99213",
                        "serviceDate": "2024-06-15",
                        "referenceId": "ref_001",
                    },
                    "remittance": {
                        "carcs": [{"code": "CO45"}],
                    },
                }
            ],
            pos="11",
        )
        contexts = extract_service_line_contexts(claim)
        assert len(contexts) == 1
        assert contexts[0]["cpt_code"] == "99213"
        assert contexts[0]["place_of_service"] == "11"
        assert contexts[0]["denial_category"] == "COVERAGE"
        assert contexts[0]["service_date"] == "2024-06-15"
        assert contexts[0]["reference_id"] == "ref_001"

    def test_co50_billing_denial(self):
        """CO50 CARC should classify as BILLING denial."""
        claim = self._make_claim_object(
            service_lines=[
                {
                    "submission": {
                        "procedureCode": "99213",
                    },
                    "remittance": {
                        "carcs": [{"code": "CO50"}],
                    },
                }
            ]
        )
        contexts = extract_service_line_contexts(claim)
        assert contexts[0]["denial_category"] == "BILLING"

    def test_no_carcs_defaults_to_coverage(self):
        """No CARCs should default to COVERAGE denial category."""
        claim = self._make_claim_object(
            service_lines=[
                {
                    "submission": {"procedureCode": "99213"},
                    "remittance": {"carcs": []},
                }
            ]
        )
        contexts = extract_service_line_contexts(claim)
        assert contexts[0]["denial_category"] == "COVERAGE"

    def test_skips_empty_cpt(self):
        """Lines without CPT code should be skipped."""
        claim = self._make_claim_object(
            service_lines=[
                {
                    "submission": {"procedureCode": ""},
                    "remittance": {"carcs": []},
                }
            ]
        )
        contexts = extract_service_line_contexts(claim)
        assert len(contexts) == 0

    def test_multiple_service_lines(self):
        """Should extract context for each service line."""
        claim = self._make_claim_object(
            service_lines=[
                {
                    "submission": {"procedureCode": "99213"},
                    "remittance": {"carcs": []},
                },
                {
                    "submission": {"procedureCode": "99214"},
                    "remittance": {"carcs": [{"code": "CO50"}]},
                },
            ]
        )
        contexts = extract_service_line_contexts(claim)
        assert len(contexts) == 2
        assert contexts[0]["cpt_code"] == "99213"
        assert contexts[0]["denial_category"] == "COVERAGE"
        assert contexts[1]["cpt_code"] == "99214"
        assert contexts[1]["denial_category"] == "BILLING"

    def test_empty_claim_object(self):
        """Empty claim object should return empty list."""
        contexts = extract_service_line_contexts({})
        assert contexts == []

    def test_default_claim_type(self):
        """Claim type should default to PROFESSIONAL."""
        claim = self._make_claim_object(
            service_lines=[
                {
                    "submission": {"procedureCode": "99213"},
                    "remittance": {"carcs": []},
                }
            ]
        )
        contexts = extract_service_line_contexts(claim)
        assert contexts[0]["claim_type"] == "PROFESSIONAL"


# ============================================================================
# PolicyEnrichmentNode tests
# ============================================================================


class TestPolicyEnrichmentNode:
    """Test the PolicyEnrichmentNode Haystack component (MCP-based)."""

    @pytest.fixture(autouse=True)
    def enable_feature_flag(self):
        """Enable the enhanced-pipeline feature flag for all tests in this class.

        Individual tests that need the flag OFF should override this with their
        own patch.
        """
        with patch(
            "app.components.formatters.policy_enrichment.feature_flag_service",
            new_callable=AsyncMock,
        ) as mock_ff:
            mock_ff.is_enabled.return_value = True
            yield mock_ff

    def _make_claim_object(self):
        """Build a realistic test claim object."""
        return {
            "claim": {
                "loop2000b": {
                    "payer": {
                        "name": "UHC Medicare Advantage PPO",
                        "aliasName": "United Healthcare",
                    }
                },
                "loop2300": {"placeOfService": "11"},
                "serviceLines": [
                    {
                        "submission": {
                            "procedureCode": "99213",
                            "serviceDate": "2024-06-15",
                            "referenceId": "charge_001",
                        },
                        "remittance": {
                            "carcs": [{"code": "CO45"}],
                        },
                    }
                ],
            }
        }

    def _make_mcp_tools(
        self,
        plans_result=None,
        policies_result=None,
        plans_side_effect=None,
        policies_side_effect=None,
    ):
        """Create mock MCPTool instances.

        Args:
            plans_result: Raw result for query_plans ainvoke.
            policies_result: Raw result for query_policies ainvoke.
            plans_side_effect: Side effect for query_plans ainvoke.
            policies_side_effect: Side effect for query_policies ainvoke.

        Returns:
            Tuple of (query_plans_tool, query_policies_tool) mocks.

        """
        plans_tool = MagicMock()
        policies_tool = MagicMock()

        if plans_side_effect:
            plans_tool.ainvoke = AsyncMock(side_effect=plans_side_effect)
        else:
            plans_tool.ainvoke = AsyncMock(return_value=plans_result or {"result": []})

        if policies_side_effect:
            policies_tool.ainvoke = AsyncMock(side_effect=policies_side_effect)
        else:
            policies_tool.ainvoke = AsyncMock(
                return_value=policies_result or {"result": []}
            )

        return plans_tool, policies_tool

    @pytest.mark.asyncio
    async def test_unconfigured_mcp_returns_empty(self):
        """Should return empty enrichment when MCP_SERVER_URL is not set."""
        with patch(
            "app.components.formatters.policy_enrichment.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = ""
            node = PolicyEnrichmentNode()
            result = await node.run_async(claim_object=self._make_claim_object())

        assert "policy_enrichment" in result
        pe = result["policy_enrichment"]
        assert pe["policy_bot_enrichment"] == []
        assert pe["policy_bot_enrichment_timestamp"] is None

    @pytest.mark.asyncio
    async def test_no_payer_name_returns_empty(self):
        """Should return empty enrichment when no payer name found."""
        plans_tool, policies_tool = self._make_mcp_tools()

        with patch(
            "app.components.formatters.policy_enrichment.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp:7000"
            node = PolicyEnrichmentNode(
                query_plans_tool=plans_tool,
                query_policies_tool=policies_tool,
            )

        claim = {"claim": {"loop2000b": {"payer": {}}, "serviceLines": []}}
        result = await node.run_async(claim_object=claim)

        pe = result["policy_enrichment"]
        assert pe["policy_bot_enrichment"] == []
        # Without a plan_mapping_result the code returns a generic unmapped message
        assert pe.get("message") is not None

    @pytest.mark.asyncio
    async def test_unmapped_plan_returns_empty(self):
        """Should return empty enrichment for unmapped payer names."""
        plans_tool, policies_tool = self._make_mcp_tools()

        with patch(
            "app.components.formatters.policy_enrichment.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp:7000"
            node = PolicyEnrichmentNode(
                query_plans_tool=plans_tool,
                query_policies_tool=policies_tool,
            )

        claim = {
            "claim": {
                "loop2000b": {"payer": {"name": "Unknown Payer XYZ"}},
                "loop2300": {},
                "serviceLines": [],
            }
        }
        result = await node.run_async(claim_object=claim)

        pe = result["policy_enrichment"]
        assert pe["policy_bot_enrichment"] == []

    @pytest.mark.asyncio
    async def test_successful_enrichment(self):
        """Should return enrichment with policies when everything works."""
        plans_tool, policies_tool = self._make_mcp_tools(
            plans_result={
                "result": [
                    {
                        "id": "plan_1",
                        "name": "UHC Medicare Advantage",
                        "company_id": "payer_1",
                        "payer_name": "UHC",
                        "payer_type": "Commercial",
                    }
                ]
            },
            policies_result={
                "result": [
                    {
                        "id": "policy_abc",
                        "title": "Medical Necessity for E&M",
                        "policy_type": "MEDICAL_POLICY",
                        "hcpcs_codes": ["99213"],
                        "date_effective": "2023-01-01",
                        "date_expiration": "2025-12-31",
                        "scope": "SPECIFIC_PROCEDURE",
                    }
                ]
            },
        )

        with patch(
            "app.components.formatters.policy_enrichment.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp:7000"
            node = PolicyEnrichmentNode(
                query_plans_tool=plans_tool,
                query_policies_tool=policies_tool,
            )

        # plan_mapping_result is now the sole resolution path (Stage 2B)
        plan_mapping = MappingResult(
            status="SUCCESS",
            plan_name="UHC Medicare Advantage",
            raw_plan_name="UHC Medicare Advantage PPO",
            score=0.95,
        )
        result = await node.run_async(
            claim_object=self._make_claim_object(),
            plan_mapping_result=plan_mapping,
        )

        pe = result["policy_enrichment"]
        assert len(pe["policy_bot_enrichment"]) == 1
        assert pe["policy_bot_enrichment_timestamp"] is not None

        update = pe["policy_bot_enrichment"][0]
        assert update["cpt"] == "99213"
        assert update["plan"]["id"] == "plan_1"
        assert update["payer"]["name"] == "UHC"
        assert len(update["relevant_policies"]) == 1
        assert update["relevant_policies"][0]["id"] == "policy_abc"

        # Verify MCP tools were called correctly
        plans_tool.ainvoke.assert_awaited_once_with(plan_name="UHC Medicare Advantage")
        policies_tool.ainvoke.assert_awaited_once_with(
            plan_id="plan_1", cpt_code="99213"
        )

    @pytest.mark.asyncio
    async def test_no_policies_found_status(self):
        """Should return no_policies_found when MCP returns empty."""
        plans_tool, policies_tool = self._make_mcp_tools(
            plans_result={
                "result": [
                    {
                        "id": "plan_1",
                        "name": "UHC Medicare Advantage",
                        "company_id": "payer_1",
                        "payer_name": "UHC",
                    }
                ]
            },
            policies_result={"result": []},
        )

        with patch(
            "app.components.formatters.policy_enrichment.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp:7000"
            node = PolicyEnrichmentNode(
                query_plans_tool=plans_tool,
                query_policies_tool=policies_tool,
            )

        result = await node.run_async(claim_object=self._make_claim_object())

        pe = result["policy_enrichment"]
        assert pe["policy_bot_enrichment"] == []

    @pytest.mark.asyncio
    async def test_exception_returns_empty_gracefully(self):
        """Should handle MCP exceptions gracefully."""
        plans_tool, policies_tool = self._make_mcp_tools(
            plans_side_effect=Exception("Connection refused"),
        )

        with patch(
            "app.components.formatters.policy_enrichment.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp:7000"
            node = PolicyEnrichmentNode(
                query_plans_tool=plans_tool,
                query_policies_tool=policies_tool,
            )

        result = await node.run_async(claim_object=self._make_claim_object())

        pe = result["policy_enrichment"]
        # MCP error in _resolve_plan returns None → empty enrichment
        assert pe["policy_bot_enrichment"] == []

    @pytest.mark.asyncio
    async def test_owned_query_plans_tool_is_recreated_and_retried(self):
        """A stale owned MCP session should be replaced and retried once."""
        stale_plans_tool = MagicMock()
        stale_plans_tool.ainvoke = AsyncMock(side_effect=TimeoutError("stale"))

        policies_tool = MagicMock()
        policies_tool.ainvoke = AsyncMock(return_value={"result": []})

        fresh_plans_tool = MagicMock()
        fresh_plans_tool.ainvoke = AsyncMock(
            return_value={"result": [{"id": "plan_1", "name": "Humana"}]}
        )

        with patch(
            "app.components.formatters.policy_enrichment.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp:7000/mcp"
            with patch(
                "app.components.formatters.policy_enrichment.MCPTool",
                side_effect=[stale_plans_tool, policies_tool, fresh_plans_tool],
            ):
                node = PolicyEnrichmentNode()
                plan_id, plan = await node._resolve_plan("Humana")

        assert plan_id == "plan_1"
        assert plan["name"] == "Humana"
        stale_plans_tool.close.assert_called_once()
        stale_plans_tool.ainvoke.assert_awaited_once_with(plan_name="Humana")
        fresh_plans_tool.ainvoke.assert_awaited_once_with(plan_name="Humana")

    def test_sync_run_raises_not_implemented(self):
        """Sync run() should raise NotImplementedError."""
        with patch(
            "app.components.formatters.policy_enrichment.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = ""
            node = PolicyEnrichmentNode()
        with pytest.raises(NotImplementedError):
            node.run(claim_object={})

    @pytest.mark.asyncio
    async def test_plan_not_found_in_policybot(self):
        """Should return empty when plan name doesn't resolve."""
        plans_tool, policies_tool = self._make_mcp_tools(
            plans_result={"result": []},
        )

        with patch(
            "app.components.formatters.policy_enrichment.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp:7000"
            node = PolicyEnrichmentNode(
                query_plans_tool=plans_tool,
                query_policies_tool=policies_tool,
            )

        # Must pass a SUCCESS plan_mapping_result so the MCP lookup is attempted;
        # the plans_tool returns empty, which triggers the "not found" message.
        plan_mapping = MappingResult(
            status="SUCCESS",
            plan_name="UHC Medicare Advantage PPO",
            raw_plan_name="UHC Medicare Advantage PPO",
            score=0.9,
        )
        result = await node.run_async(
            claim_object=self._make_claim_object(),
            plan_mapping_result=plan_mapping,
        )

        pe = result["policy_enrichment"]
        assert pe["policy_bot_enrichment"] == []
        assert "not found" in (pe.get("message") or "").lower()

    @pytest.mark.asyncio
    async def test_feature_flag_disabled_returns_empty_without_mcp_calls(self):
        """Should return empty enrichment immediately when feature flag is off."""
        plans_tool, policies_tool = self._make_mcp_tools()

        with patch(
            "app.components.formatters.policy_enrichment.feature_flag_service",
            new_callable=AsyncMock,
        ) as mock_ff:
            mock_ff.is_enabled.return_value = False
            with patch(
                "app.components.formatters.policy_enrichment.settings"
            ) as mock_settings:
                mock_settings.MCP_SERVER_URL = "http://mcp:7000"
                node = PolicyEnrichmentNode(
                    query_plans_tool=plans_tool,
                    query_policies_tool=policies_tool,
                )
            result = await node.run_async(claim_object=self._make_claim_object())

        pe = result["policy_enrichment"]
        assert pe is None
        # No MCP calls should have been made
        plans_tool.ainvoke.assert_not_awaited()
        policies_tool.ainvoke.assert_not_awaited()


# ============================================================================
# _empty_enrichment() tests
# ============================================================================


class TestEmptyEnrichment:
    """Test the empty enrichment helper."""

    def test_default_empty(self):
        """Should return empty structure with no message."""
        result = _empty_enrichment()
        assert result["policy_bot_enrichment"] == []
        assert result["policy_bot_enrichment_timestamp"] is None
        assert result["message"] == ""

    def test_with_message(self):
        """Should include the message."""
        result = _empty_enrichment("test message")
        assert result["message"] == "test message"


# ============================================================================
# Pydantic model tests
# ============================================================================


class TestPolicyEnrichmentModels:
    """Test Pydantic models for policy enrichment."""

    def test_policy_info_creation(self):
        """Should create PolicyInfo with required fields."""
        policy = PolicyInfo(id="pol_1", score=85)
        assert policy.id == "pol_1"
        assert policy.score == 85
        assert policy.title is None

    def test_policy_update_creation(self):
        """Should create PolicyUpdate with nested models."""
        update = PolicyUpdate(
            cpt="99213",
            payer=PolicyPayerInfo(name="UHC"),
            plan=PolicyPlanInfo(id="plan_1", name="UHC Medicare"),
            relevant_policies=[PolicyInfo(id="pol_1", score=85)],
        )
        assert update.cpt == "99213"
        assert update.plan.name == "UHC Medicare"
        assert len(update.relevant_policies) == 1

    def test_policy_enrichment_result_defaults(self):
        """Should have sensible defaults."""
        result = PolicyEnrichmentResult(updates=[])
        assert result.status == "success"
        assert result.updates == []
        assert result.message is None

    def test_model_dump_roundtrip(self):
        """Model dump should produce valid dict."""
        update = PolicyUpdate(
            line_reference_id="ref_001",
            cpt="99213",
            payer=PolicyPayerInfo(id="p1", name="UHC"),
            plan=PolicyPlanInfo(id="plan_1", name="UHC Medicare"),
            relevant_policies=[
                PolicyInfo(
                    id="pol_1",
                    title="Test Policy",
                    score=85,
                    type="MEDICAL_POLICY",
                )
            ],
        )
        dumped = update.model_dump()
        assert dumped["cpt"] == "99213"
        assert dumped["relevant_policies"][0]["id"] == "pol_1"
        assert dumped["relevant_policies"][0]["score"] == 85


# ============================================================================
# parse_mcp_result() tests
# ============================================================================


class TestParseMcpResult:
    """Test the shared MCP result parser."""

    def test_direct_result_list(self):
        """Should pass through result list directly."""
        raw = {"result": [{"id": "1"}]}
        assert parse_mcp_result(raw) == {"result": [{"id": "1"}]}

    def test_structured_content_envelope(self):
        """Should unwrap structuredContent.result."""
        raw = {"structuredContent": {"result": [{"id": "2"}]}}
        assert parse_mcp_result(raw) == {"result": [{"id": "2"}]}

    def test_content_text_json_list(self):
        """Should parse content[0].text JSON list."""
        raw = {"content": [{"type": "text", "text": '[{"id": "3"}]'}]}
        assert parse_mcp_result(raw) == {"result": [{"id": "3"}]}

    def test_string_input(self):
        """Should parse JSON string input."""
        raw = '{"result": [{"id": "4"}]}'
        assert parse_mcp_result(raw) == {"result": [{"id": "4"}]}

    def test_non_dict_returns_empty(self):
        """Should return empty dict for non-dict, non-string input."""
        assert parse_mcp_result(42) == {}  # type: ignore[arg-type]

    def test_invalid_json_returns_empty(self):
        """Should return empty dict for invalid JSON string."""
        assert parse_mcp_result("not json") == {}

    def test_empty_result(self):
        """Should return dict with empty result list."""
        raw = {"result": []}
        assert parse_mcp_result(raw) == {"result": []}

    def test_no_matching_shape(self):
        """Should return empty dict when no envelope matches."""
        raw = {"data": [{"id": "5"}]}
        assert parse_mcp_result(raw) == {}
