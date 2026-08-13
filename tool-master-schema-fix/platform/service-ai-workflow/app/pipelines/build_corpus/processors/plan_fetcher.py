"""Plan fetcher component for the build corpus pipeline.

Retrieves raw insurance plan records from PolicyBot via the MCP server's
``query_plans`` tool, following the same pattern as
:class:`~app.components.formatters.policy_enrichment.PolicyEnrichmentNode`.
"""

from typing import Any

from haystack_integrations.tools.mcp import MCPTool, StreamableHttpServerInfo
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.models.build_corpus import RawPlan
from app.observability import described_component as component
from app.utils.mcp import parse_mcp_result

logger = setup_logging()


@component
class PlanFetcherNode:
    """Fetch raw plan records from PolicyBot via the MCP server.

    Uses the ``query_plans`` MCP tool, following the same pattern as
    :class:`~app.components.formatters.policy_enrichment.PolicyEnrichmentNode`.
    All traffic to PolicyBot is routed through the MCP server — no direct
    HTTP calls are made.
    """

    def __init__(
        self,
        query_plans_tool: MCPTool | None = None,
    ) -> None:
        """Initialize PlanFetcherNode with optional MCP tool."""
        mcp_server_url = settings.MCP_SERVER_URL
        self._mcp_configured = bool(mcp_server_url)

        if self._mcp_configured:
            server_info = StreamableHttpServerInfo(url=mcp_server_url, timeout=300)
            self.query_plans_tool = query_plans_tool or MCPTool(
                name="query_plans",
                server_info=server_info,
                description="Query PolicyBot for plans.",
            )
        else:
            self.query_plans_tool = query_plans_tool  # type: ignore[assignment]

    # ── Haystack interface ───────────────────────────────────────────────

    @component.output_types(plans=list[RawPlan])
    def run(self, fetch_limit: int | None = None) -> dict[str, Any]:
        """Sync stub – enforces async execution."""
        raise NotImplementedError(
            "PlanFetcherNode only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(plans=list[RawPlan])
    async def run_async(self, fetch_limit: int | None = None) -> dict[str, Any]:
        """Fetch plans from PolicyBot via MCP and return typed models."""
        if not self._mcp_configured:
            logger.error("MCP_SERVER_URL is not configured.")
            return {"plans": []}

        logger.info("Fetching plans from PolicyBot via MCP", fetch_limit=fetch_limit)

        try:
            kwargs = {"limit": fetch_limit} if fetch_limit is not None else {}
            raw_result = await self.query_plans_tool.ainvoke(**kwargs)
        except Exception as exc:
            logger.error("MCP query_plans failed", error=str(exc), exc_info=True)
            return {"plans": []}

        parsed = parse_mcp_result(raw_result)
        raw_list = parsed.get("result", [])
        if not raw_list:
            logger.warning("query_plans returned no plans (empty result list).")
            return {"plans": []}

        plans: list[RawPlan] = []
        for item in raw_list:
            # payer_name is not returned by PolicyBot's queryPlans endpoint;
            # derive it from company_name if present, else leave null.
            payer_name = (
                item.get("payer_name") or item.get("company_name") or item.get("payer")
            )
            plans.append(
                RawPlan(
                    id=item.get("id", ""),
                    name=item.get("name", "Unknown"),
                    payer_name=payer_name,
                    metadata=item,
                )
            )

        logger.info(
            "Plans fetched from PolicyBot", count=len(plans), fetch_limit=fetch_limit
        )
        return {"plans": plans}
