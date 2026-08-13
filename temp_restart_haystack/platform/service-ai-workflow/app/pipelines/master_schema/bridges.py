"""Bridge gateway that runs the plan-mapping pipeline from within master_schema.

``PlanMappingBridgeNode`` sits at **Stage 2B** of the master-schema pipeline,
immediately after ``Loop2000BRetrieverNode``.  It extracts payer information
from the raw ``loop_2000b`` SQL rows and delegates to the ``plan_mapping``
pipeline to produce a :class:`~app.models.plan_mapping.MappingResult`.

Because Stage 2B depends **only** on Stage 2, Haystack's ``AsyncPipeline``
will schedule it to run **in parallel with Stages 3–4** (claim formatting and
diagnosis-code enrichment).  By the time Stage 4B's ``PolicyEnrichmentNode``
begins, the mapping result is already resolved — no additional ES read is
needed; the result flows directly through the pipeline graph.

The result is consumed by ``PolicyEnrichmentNode`` as the sole plan
resolution path — there are no longer any hardcoded fallback rules.
"""

from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.models.plan_mapping import MappingResult
from app.observability import described_component as component

logger = setup_logging()


@component
class PlanMappingBridgeNode:
    """Run the plan-mapping pipeline from within the master-schema pipeline.

    Accepts the raw ``loop_2000b`` rows produced by
    :class:`~app.pipelines.master_schema.gateways.Loop2000BRetrieverNode`,
    extracts payer identifiers, and invokes the ``plan_mapping`` pipeline to
    resolve the canonical PolicyBot plan.

    On any error the component returns a ``MappingResult`` with
    ``status="NO_MATCH"`` so that ``PolicyEnrichmentNode`` falls back
    gracefully to its existing deterministic rules.

    Inputs:
        loop_2000b: List of raw SQL rows from Loop2000BRetrieverNode.
            The first row's ``claim_payer_name`` / ``payer_alias_name`` and
            ``payer_nbr`` fields are used.

    Outputs:
        plan_mapping_result: Resolved :class:`MappingResult`.
            ``status`` will be ``SUCCESS`` when the pipeline found a
            confident match, or ``NO_MATCH`` / ``NEEDS_REVIEW`` otherwise.
    """

    @component.output_types(plan_mapping_result=MappingResult)
    def run(self, loop_2000b: list[dict]) -> dict[str, Any]:
        """Sync stub – enforces async execution."""
        raise NotImplementedError(
            "PlanMappingBridgeNode only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(plan_mapping_result=MappingResult)
    async def run_async(self, loop_2000b: list[dict]) -> dict[str, Any]:
        """Resolve a PolicyBot plan name for the claim's payer.

        Args:
            loop_2000b: Raw SQL rows from Loop2000BRetrieverNode.

        Returns:
            ``{"plan_mapping_result": MappingResult}`` — always returns a
            valid ``MappingResult``; on failure ``status`` is ``NO_MATCH``.

        """
        if not loop_2000b:
            logger.info("PlanMappingBridgeNode: empty loop_2000b — skipping")
            return {
                "plan_mapping_result": MappingResult(
                    status="NO_MATCH",
                    score=0.0,
                    raw_plan_name="",
                )
            }

        row = loop_2000b[0]

        # Extract payer name — mirror the priority order used by
        # PolicyEnrichmentNode._extract_payer_name():
        #   1. claim_payer_name  (from dbo.claims)
        #   2. payer_alias_name  (alias / normalized name)
        raw_plan_name: str = (
            str(row.get("claim_payer_name") or "").strip()
            or str(row.get("payer_alias_name") or "").strip()
        )
        if not raw_plan_name:
            logger.info("PlanMappingBridgeNode: no payer name in loop_2000b — skipping")
            return {
                "plan_mapping_result": MappingResult(
                    status="NO_MATCH",
                    score=0.0,
                    raw_plan_name="",
                )
            }

        # payer_nbr comes from the LEFT JOIN to payer_mstr in the 2000b query
        payer_number_id: str | None = str(row.get("payer_nbr") or "").strip() or None

        logger.info(
            f"PlanMappingBridgeNode: resolving '{raw_plan_name}' "
            f"(payer_nbr={payer_number_id!r})"
        )

        try:
            # Lazy import breaks the circular dependency:
            # plan_mapping_bridge → app.pipelines.__init__ → denied_claims_remediation
            # pipeline → unified_claim_processor → master_schema → plan_mapping_bridge
            from app.pipelines.registry import get_pipeline  # noqa: PLC0415

            pipeline = await get_pipeline("plan_mapping")
            result: MappingResult = await pipeline.run(  # type: ignore[union-attr]
                raw_plan_name=raw_plan_name,
                payer_number_id=payer_number_id,
            )
        except Exception as exc:
            logger.error(
                f"PlanMappingBridgeNode: plan_mapping pipeline failed "
                f"for '{raw_plan_name}': {exc}",
                exc_info=True,
            )
            return {
                "plan_mapping_result": MappingResult(
                    status="NO_MATCH",
                    score=0.0,
                    raw_plan_name=raw_plan_name,
                    payer_number_id=payer_number_id,
                )
            }

        logger.info(
            f"PlanMappingBridgeNode: '{raw_plan_name}' → "
            f"plan_name={result.plan_name!r}, status={result.status}"
        )
        return {"plan_mapping_result": result}
