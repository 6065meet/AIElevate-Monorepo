"""Gate components for denied-claims unified claim processing."""

from typing import Any

from app.observability import described_component as component


@component
class ShouldProceedGate:
    """Gate execution based on master-schema success."""

    @component.output_types(claim_id=str, org_id=str)
    def run(
        self,
        should_proceed: bool,
        claim_id: str,
        org_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Raise because this component only supports async execution."""
        raise NotImplementedError(
            "ShouldProceedGate only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(claim_id=str, org_id=str)
    async def run_async(
        self,
        should_proceed: bool,
        claim_id: str,
        org_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Pass through claim inputs only when downstream execution is allowed."""
        if not should_proceed:
            raise RuntimeError(
                "Master schema failed; aborting before single-claim processing "
                f"for claim_id={claim_id}"
            )

        return {
            "claim_id": claim_id,
            "org_id": org_id,
        }
