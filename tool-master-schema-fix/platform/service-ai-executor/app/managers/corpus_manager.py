"""Corpus build triggers for executor-driven prerequisite workflows.

The executor simply fires a POST to ``service-ai-workflow``'s
workflow endpoints. All readiness checks, locking, and
incremental logic are handled by the workflow service.
"""

from __future__ import annotations

from datetime import UTC, datetime

from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

logger = setup_logging(__name__)


def current_icd10_fiscal_year(now: datetime | None = None) -> str:
    """Return the ICD-10-CM fiscal year for the provided timestamp."""
    timestamp = now or datetime.now(UTC)
    fiscal_year = timestamp.year + 1 if timestamp.month >= 10 else timestamp.year
    return str(fiscal_year)


def recent_icd10_fiscal_years(
    now: datetime | None = None,
) -> tuple[str, str, str]:
    """Return the current ICD-10-CM fiscal year and the two prior years."""
    current_fiscal_year = int(current_icd10_fiscal_year(now))
    return (
        str(current_fiscal_year),
        str(current_fiscal_year - 1),
        str(current_fiscal_year - 2),
    )


async def trigger_build_corpus(api_client: APIClient) -> bool:
    """Fire-and-forget POST to the build_corpus endpoint on service-ai-workflow.

    Returns ``True`` only if the workflow service returns a 2xx response.
    """
    try:
        response = await api_client.post(
            "/api/v1/workflows/compute/build_corpus",
            data={},
            raise_for_status=False,
        )
        if response.is_success:
            logger.info(
                "build_corpus triggered successfully, status=%s",
                response.status_code,
            )
            return True
        logger.error(
            "build_corpus returned unexpected status=%s — trigger failed",
            response.status_code,
        )
        return False
    except Exception:
        logger.error(
            "Failed to trigger build_corpus on service-ai-workflow",
            exc_info=True,
        )
        return False


async def trigger_icd10_collection(
    api_client: APIClient,
    *,
    fiscal_year: str,
    force_refresh: bool = False,
) -> bool:
    """Fire-and-forget POST to the icd10_collection endpoint."""
    try:
        response = await api_client.post(
            "/api/v1/workflows/compute/icd10_collection",
            data={
                "fiscal_year": fiscal_year,
                "force_refresh": force_refresh,
            },
            raise_for_status=False,
        )
        if response.is_success:
            logger.info(
                "icd10_collection triggered successfully, status=%s, fiscal_year=%s",
                response.status_code,
                fiscal_year,
            )
            return True
        logger.error(
            "icd10_collection returned unexpected status=%s for fiscal_year=%s",
            response.status_code,
            fiscal_year,
        )
        return False
    except Exception:
        logger.error(
            "Failed to trigger icd10_collection on service-ai-workflow "
            "for fiscal_year=%s",
            fiscal_year,
            exc_info=True,
        )
        return False


async def trigger_cms_coverage_collection(
    api_client: APIClient,
    *,
    force_refresh: bool = False,
) -> bool:
    """Fire-and-forget POST to the cms_coverage_collection endpoint."""
    try:
        response = await api_client.post(
            "/api/v1/workflows/compute/cms_coverage_collection",
            data={"force_refresh": force_refresh},
            raise_for_status=False,
        )
        if response.is_success:
            logger.info(
                "cms_coverage_collection triggered successfully, status=%s",
                response.status_code,
            )
            return True
        logger.error(
            "cms_coverage_collection returned unexpected status=%s",
            response.status_code,
        )
        return False
    except Exception:
        logger.error(
            "Failed to trigger cms_coverage_collection on service-ai-workflow",
            exc_info=True,
        )
        return False
