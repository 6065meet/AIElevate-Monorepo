"""Shared helpers for the denied claims remediation pipeline package."""

from __future__ import annotations

import inspect
from typing import Any


class _LazyUnifiedClaimProcessor:
    """Import the heavy unified claim processor only when instantiated."""

    def __new__(cls, *args: Any, **kwargs: Any) -> Any:
        from app.pipelines.denied_claims_remediation.processors import (
            unified_claim_processor as _unified_claim_processor,
        )

        return _unified_claim_processor.UnifiedClaimProcessor(*args, **kwargs)


class _LazyUnifiedClaimProcessorModule:
    """Expose the same patchable shape as the original imported module."""

    UnifiedClaimProcessor = _LazyUnifiedClaimProcessor


unified_claim_processor = _LazyUnifiedClaimProcessorModule()


async def _maybe_await(result: Any) -> Any:
    """Await a result when needed and pass through plain values unchanged."""
    if inspect.isawaitable(result):
        return await result
    return result
