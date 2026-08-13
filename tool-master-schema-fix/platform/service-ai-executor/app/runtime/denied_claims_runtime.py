"""Shared denied-claims runtime coordination helpers."""

from __future__ import annotations

from library_ai_redis_client import ExecutionRuntimeCoordinator

from app.core.config import settings
from app.runtime.redis_runtime import build_key_builder, get_redis_manager


def get_denied_claims_runtime_coordinator() -> ExecutionRuntimeCoordinator:
    """Return the shared denied-claims runtime coordinator."""
    return ExecutionRuntimeCoordinator(
        get_redis_manager(),
        pipeline=settings.DENIED_CLAIMS_PIPELINE_SLUG,
        subject_type="org",
        key_builder=build_key_builder(
            prefix=settings.EXECUTION_RUNTIME_REDIS_KEY_PREFIX
        ),
        ttl_s=settings.DENIED_CLAIMS_RUNTIME_TTL_SECONDS,
        fail_open=False,
    )
