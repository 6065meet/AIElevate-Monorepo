"""Tests for PlanFetcherNode build-corpus processor."""

import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.models.build_corpus import RawPlan
from app.pipelines.build_corpus.processors.plan_fetcher import PlanFetcherNode

# ── __init__ ──────────────────────────────────────────────────────────────────


class TestPlanFetcherNodeInit:
    """Tests for PlanFetcherNode.__init__."""

    def test_no_limit_attr_on_instance(self):
        """PlanFetcherNode should not store a limit on the instance."""
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = ""
            node = PlanFetcherNode()
        assert not hasattr(node, "limit")

    def test_mcp_not_configured_when_url_empty(self):
        """_mcp_configured should be False when MCP_SERVER_URL is falsy."""
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = ""
            node = PlanFetcherNode()
        assert not node._mcp_configured
        assert node.query_plans_tool is None

    def test_mcp_configured_when_url_set(self):
        """_mcp_configured should be True when MCP_SERVER_URL is present."""
        mock_tool = MagicMock()
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp-server:8080"
            node = PlanFetcherNode(query_plans_tool=mock_tool)
        assert node._mcp_configured
        assert node.query_plans_tool is mock_tool

    def test_provided_tool_used_when_mcp_configured(self):
        """If MCP is configured but a tool is explicitly provided, it should be used."""
        injected_tool = MagicMock()
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp-server:8080"
            node = PlanFetcherNode(query_plans_tool=injected_tool)
        assert node.query_plans_tool is injected_tool


# ── run / run_async ───────────────────────────────────────────────────────────


class TestPlanFetcherNodeRun:
    """Tests for PlanFetcherNode.run (sync stub) and run_async."""

    def test_run_raises_not_implemented(self):
        """Synchronous run() must raise NotImplementedError."""
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = ""
            node = PlanFetcherNode()
        with pytest.raises(NotImplementedError):
            node.run()

    def test_run_async_returns_empty_when_not_configured(self):
        """run_async should return empty plan list when MCP is not configured."""
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = ""
            node = PlanFetcherNode()
        result = asyncio.run(node.run_async())
        assert result == {"plans": []}

    def test_run_async_returns_empty_on_mcp_exception(self):
        """run_async should return empty plans when the MCP tool raises an error."""
        mock_tool = AsyncMock()
        mock_tool.ainvoke = AsyncMock(
            side_effect=RuntimeError("MCP connection refused")
        )
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp-server:8080"
            node = PlanFetcherNode(query_plans_tool=mock_tool)
        result = asyncio.run(node.run_async())
        assert result == {"plans": []}

    def test_run_async_returns_empty_on_empty_result_list(self):
        """run_async should return empty plans when query_plans returns no records."""
        mock_tool = AsyncMock()
        mock_tool.ainvoke = AsyncMock(return_value="raw_mcp_response")
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp-server:8080"
            node = PlanFetcherNode(query_plans_tool=mock_tool)
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.parse_mcp_result",
            return_value={"result": []},
        ):
            result = asyncio.run(node.run_async())
        assert result == {"plans": []}

    def test_run_async_builds_raw_plans_from_payer_name(self):
        """Plans with a direct payer_name field should map correctly."""
        mock_tool = AsyncMock()
        mock_tool.ainvoke = AsyncMock(return_value="raw_mcp_response")
        mcp_data = {
            "result": [
                {"id": "p1", "name": "Aetna Medicare PPO", "payer_name": "Aetna"},
            ]
        }
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp-server:8080"
            node = PlanFetcherNode(query_plans_tool=mock_tool)
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.parse_mcp_result",
            return_value=mcp_data,
        ):
            result = asyncio.run(node.run_async())
        plans = result["plans"]
        assert len(plans) == 1
        assert isinstance(plans[0], RawPlan)
        assert plans[0].id == "p1"
        assert plans[0].name == "Aetna Medicare PPO"
        assert plans[0].payer_name == "Aetna"

    def test_run_async_falls_back_to_company_name(self):
        """When payer_name is absent, company_name should be used as fallback."""
        mock_tool = AsyncMock()
        mock_tool.ainvoke = AsyncMock(return_value="raw_mcp_response")
        mcp_data = {
            "result": [
                {"id": "p2", "name": "Cigna HMO", "company_name": "Cigna Health"},
            ]
        }
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp-server:8080"
            node = PlanFetcherNode(query_plans_tool=mock_tool)
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.parse_mcp_result",
            return_value=mcp_data,
        ):
            result = asyncio.run(node.run_async())
        assert result["plans"][0].payer_name == "Cigna Health"

    def test_run_async_falls_back_to_payer_field(self):
        """When both payer_name and company_name are absent, payer should be used."""
        mock_tool = AsyncMock()
        mock_tool.ainvoke = AsyncMock(return_value="raw_mcp_response")
        mcp_data = {
            "result": [
                {"id": "p3", "name": "UHC PPO", "payer": "UnitedHealth"},
            ]
        }
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp-server:8080"
            node = PlanFetcherNode(query_plans_tool=mock_tool)
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.parse_mcp_result",
            return_value=mcp_data,
        ):
            result = asyncio.run(node.run_async())
        assert result["plans"][0].payer_name == "UnitedHealth"

    def test_run_async_payer_name_is_none_when_no_payer_fields(self):
        """Plans with no payer info should have payer_name=None."""
        mock_tool = AsyncMock()
        mock_tool.ainvoke = AsyncMock(return_value="raw_mcp_response")
        mcp_data = {
            "result": [
                {"id": "p4", "name": "Mystery Plan"},
            ]
        }
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp-server:8080"
            node = PlanFetcherNode(query_plans_tool=mock_tool)
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.parse_mcp_result",
            return_value=mcp_data,
        ):
            result = asyncio.run(node.run_async())
        assert result["plans"][0].payer_name is None

    def test_run_async_passes_fetch_limit_to_mcp_tool(self):
        """run_async should forward fetch_limit to the MCP tool when provided."""
        mock_tool = AsyncMock()
        mock_tool.ainvoke = AsyncMock(return_value="raw_mcp_response")
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp-server:8080"
            node = PlanFetcherNode(query_plans_tool=mock_tool)
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.parse_mcp_result",
            return_value={"result": [{"id": "p1", "name": "Plan A"}]},
        ):
            asyncio.run(node.run_async(fetch_limit=500))
        mock_tool.ainvoke.assert_awaited_once_with(limit=500)

    def test_run_async_no_limit_when_fetch_limit_not_provided(self):
        """run_async should invoke the MCP tool with no limit when fetch_limit is None.

        When no fetch_limit is passed, the MCP tool should be called without a
        limit argument so PolicyBot returns all available plans.
        """
        mock_tool = AsyncMock()
        mock_tool.ainvoke = AsyncMock(return_value="raw_mcp_response")
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp-server:8080"
            node = PlanFetcherNode(query_plans_tool=mock_tool)
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.parse_mcp_result",
            return_value={"result": [{"id": "p1", "name": "Plan A"}]},
        ):
            asyncio.run(node.run_async())
        mock_tool.ainvoke.assert_awaited_once_with()

    def test_run_async_returns_multiple_plans(self):
        """All records in the MCP response should be returned as RawPlan objects."""
        mock_tool = AsyncMock()
        mock_tool.ainvoke = AsyncMock(return_value="raw_mcp_response")
        mcp_data = {
            "result": [
                {"id": "p1", "name": "Plan A", "payer_name": "Payer 1"},
                {"id": "p2", "name": "Plan B", "payer_name": "Payer 2"},
                {"id": "p3", "name": "Plan C", "payer_name": "Payer 3"},
            ]
        }
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.settings"
        ) as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp-server:8080"
            node = PlanFetcherNode(query_plans_tool=mock_tool)
        with patch(
            "app.pipelines.build_corpus.processors.plan_fetcher.parse_mcp_result",
            return_value=mcp_data,
        ):
            result = asyncio.run(node.run_async())
        assert len(result["plans"]) == 3
        assert all(isinstance(p, RawPlan) for p in result["plans"])
