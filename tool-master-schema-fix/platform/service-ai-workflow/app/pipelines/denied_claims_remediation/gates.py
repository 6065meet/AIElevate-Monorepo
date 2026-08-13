"""Gate and lightweight flow-control components for denied claims remediation."""

from __future__ import annotations

import asyncio
from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.components.gateways.claim_processing import ClaimProcessingElasticFilterNode
from app.models.denied_claims import DeniedClaim, StoredClaim
from app.observability import described_component as component
from app.pipelines.denied_claims_remediation.helpers import _maybe_await

logger = setup_logging()


@component
class ClaimsPresenceGate:
    """Determine if any claims were retrieved."""

    @component.output_types(has_claims=bool, claim_count=int)
    def run(self, claims: list[DeniedClaim]) -> dict[str, Any]:
        """Enforce async-only execution."""
        raise NotImplementedError(
            "ClaimsPresenceGate only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(has_claims=bool, claim_count=int)
    async def run_async(self, claims: list[DeniedClaim]) -> dict[str, Any]:
        """Return whether any claims were found."""
        claim_count = len(claims)
        has_claims = claim_count > 0
        logger.info("Retrieved %s claims", claim_count)
        return {"has_claims": has_claims, "claim_count": claim_count}


@component
class ExistingClaimsFilterWithFallback:
    """Filter existing claims with fallback to the original list on error."""

    def __init__(
        self, filter_node: ClaimProcessingElasticFilterNode | None = None
    ) -> None:
        """Initialize the gate with an optional filter override."""
        self.filter_node = filter_node or ClaimProcessingElasticFilterNode()

    @component.output_types(filtered_claims=list[DeniedClaim])
    def run(self, claims: list[DeniedClaim], org_id: str) -> dict[str, Any]:
        """Enforce async-only execution."""
        raise NotImplementedError(
            "ExistingClaimsFilterWithFallback only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(filtered_claims=list[DeniedClaim])
    async def run_async(self, claims: list[DeniedClaim], org_id: str) -> dict[str, Any]:
        """Filter claims, or fall back to the original list on error."""
        logger.info("Step 2: Filtering existing claims...")
        try:
            if hasattr(self.filter_node, "run_async"):
                result = self.filter_node.run_async(claims=claims, org_id=org_id)
            else:
                result = self.filter_node.run(claims=claims, org_id=org_id)
            result = await _maybe_await(result)
            filtered_claims = result.get("filtered_claims", [])
            logger.info(
                "After filtering: %s new claims, %s duplicates",
                len(filtered_claims),
                len(claims) - len(filtered_claims),
            )
            return {"filtered_claims": filtered_claims}
        except Exception as filter_error:
            logger.warning("Filter error, using all claims: %s", filter_error)
            return {"filtered_claims": claims}


@component
class ElasticsearchIndexingWait:
    """Wait for Elasticsearch indexing after storing claims."""

    @component.output_types(stored_claims=list[StoredClaim])
    def run(self, stored_claims: list[StoredClaim]) -> dict[str, Any]:
        """Enforce async-only execution."""
        raise NotImplementedError(
            "ElasticsearchIndexingWait only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(stored_claims=list[StoredClaim])
    async def run_async(self, stored_claims: list[StoredClaim]) -> dict[str, Any]:
        """Sleep briefly when claims were stored to allow indexing to settle."""
        if stored_claims:
            logger.info("Waiting for Elasticsearch indexing...")
            await asyncio.sleep(3)
        else:
            logger.info("No new claims to store")
        return {"stored_claims": stored_claims}
