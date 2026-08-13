"""Feature flag facade API endpoints."""

from fastapi import APIRouter

from app.models.feature_flags import (
    EvaluateFlagRequest,
    EvaluateFlagResponse,
    EvaluateFlagsBatchRequest,
    EvaluateFlagsBatchResponse,
)
from app.services.feature_flag_facade import feature_flag_facade

router = APIRouter()


@router.post("/feature-flags/evaluate", response_model=EvaluateFlagResponse)
async def evaluate_flag(body: EvaluateFlagRequest) -> EvaluateFlagResponse:
    """Evaluate a single feature flag."""
    result = await feature_flag_facade.evaluate(
        flag_key=body.flag_key,
        default=body.default,
        context=body.context,
    )
    return EvaluateFlagResponse(**result)


@router.post("/feature-flags/evaluate-batch", response_model=EvaluateFlagsBatchResponse)
async def evaluate_flags_batch(
    body: EvaluateFlagsBatchRequest,
) -> EvaluateFlagsBatchResponse:
    """Evaluate multiple feature flags in one request."""
    results: list[EvaluateFlagResponse] = []
    for evaluation in body.evaluations:
        result = await feature_flag_facade.evaluate(
            flag_key=evaluation.flag_key,
            default=evaluation.default,
            context=evaluation.context,
        )
        results.append(EvaluateFlagResponse(**result))
    return EvaluateFlagsBatchResponse(results=results)
