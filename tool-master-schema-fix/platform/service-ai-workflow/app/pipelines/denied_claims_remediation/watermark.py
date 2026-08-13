"""Denied-claims phase-1 watermark helpers."""

from __future__ import annotations

from typing import Any

from app.core.config import settings


async def determine_run_by_timestamp_from_claim_processing(
    data_client: Any,
    org_id: str,
    *,
    logger: Any,
) -> str:
    """Determine run_by_timestamp from claim_processing state for an org."""
    try:
        query = {
            "query": {"term": {"org_id.keyword": org_id}},
            "sort": [{"claim_create_timestamp": {"order": "desc"}}],
            "size": 1,
        }
        response = await data_client.search_docs(
            "claim_processing",
            query,
        )
        hits = response.get("hits", {}).get("hits", [])

        if not hits:
            run_by_timestamp = settings.RUN_BY_TIMESTAMP
            logger.info(
                f"claim_processing index is empty for org_id={org_id}, "
                f"using DEFAULT: {run_by_timestamp}"
            )
            return run_by_timestamp

        claim_create_timestamp = (
            hits[0].get("_source", {}).get("claim_create_timestamp")
        )

        if not claim_create_timestamp:
            run_by_timestamp = settings.RUN_BY_TIMESTAMP
            logger.warning(
                f"Most recent claim_processing doc missing claim_create_timestamp "
                f"for org_id={org_id}, using DEFAULT: {run_by_timestamp}"
            )
            return run_by_timestamp

        logger.info(
            f"Determined run_by_timestamp from claim_processing "
            f"for org_id={org_id}: {claim_create_timestamp}"
        )
        return claim_create_timestamp

    except Exception as exc:
        logger.error(
            f"Error determining run_by_timestamp for org_id={org_id}: {exc}, "
            f"falling back to DEFAULT"
        )
        return settings.RUN_BY_TIMESTAMP
