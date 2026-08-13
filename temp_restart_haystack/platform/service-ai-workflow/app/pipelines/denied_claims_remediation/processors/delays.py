"""Delay components for denied-claims unified claim processing."""

import asyncio
from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

logger = setup_logging()


@component
class ElasticsearchIndexingDelay:
    """Wait briefly for master-schema indexing before single-claim reads."""

    @component.output_types(claim_id=str, org_id=str)
    def run(
        self,
        claim_id: str,
        org_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Raise because this component only supports async execution."""
        raise NotImplementedError(
            "ElasticsearchIndexingDelay only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(claim_id=str, org_id=str)
    async def run_async(
        self,
        claim_id: str,
        org_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Pause briefly and pass through claim identity inputs."""
        logger.info(f"Waiting 3s for ES indexing for claim_id={claim_id}")
        await asyncio.sleep(3)
        logger.info(f"ES indexing wait complete for claim_id={claim_id}")
        return {"claim_id": claim_id, "org_id": org_id}
