"""Adapter components for the denied claims remediation pipeline."""

from __future__ import annotations

from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.components.gateways.claim_processing import ClaimProcessingElasticPusherNode
from app.models.denied_claims import DeniedClaim, StoredClaim
from app.observability import described_component as component
from app.pipelines.denied_claims_remediation.gateways import DeniedClaimsRetrieverNode
from app.pipelines.denied_claims_remediation.helpers import _maybe_await

logger = setup_logging()


@component
class DeniedClaimsRetrieverAdapter:
    """Adapter to ensure DeniedClaimsRetrieverNode runs async in Haystack."""

    def __init__(self, retriever: DeniedClaimsRetrieverNode | None = None) -> None:
        """Initialize the adapter with an optional retriever override."""
        self.retriever = retriever or DeniedClaimsRetrieverNode()

    @component.output_types(claims=list[DeniedClaim])
    def run(
        self,
        connection_id: str,
        org_id: str,
        run_by_timestamp: str | None = None,
    ) -> dict[str, Any]:
        """Enforce async-only execution."""
        raise NotImplementedError(
            "DeniedClaimsRetrieverAdapter only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(claims=list[DeniedClaim])
    async def run_async(
        self,
        connection_id: str,
        org_id: str,
        run_by_timestamp: str | None = None,
    ) -> dict[str, Any]:
        """Fetch denied claims using the wrapped retriever."""
        if hasattr(self.retriever, "run_async"):
            result = self.retriever.run_async(
                connection_id=connection_id,
                org_id=org_id,
                run_by_timestamp=run_by_timestamp,
            )
        else:
            result = self.retriever.run(
                connection_id=connection_id,
                org_id=org_id,
                run_by_timestamp=run_by_timestamp,
            )
        return await _maybe_await(result)


@component
class ClaimProcessingElasticPusherAdapter:
    """Adapter to ensure ClaimProcessingElasticPusherNode runs async in Haystack."""

    def __init__(self, storer: ClaimProcessingElasticPusherNode | None = None) -> None:
        """Initialize the adapter with an optional storer override."""
        self.storer = storer or ClaimProcessingElasticPusherNode()

    @component.output_types(stored_claims=list[StoredClaim])
    def run(self, claims: list[DeniedClaim]) -> dict[str, Any]:
        """Enforce async-only execution."""
        raise NotImplementedError(
            "ClaimProcessingElasticPusherAdapter only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(stored_claims=list[StoredClaim])
    async def run_async(self, claims: list[DeniedClaim]) -> dict[str, Any]:
        """Store claims using the wrapped storer."""
        if hasattr(self.storer, "run_async"):
            result = self.storer.run_async(claims=claims)
        else:
            result = self.storer.run(claims=claims)
        return await _maybe_await(result)
