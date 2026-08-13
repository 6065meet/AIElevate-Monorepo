"""KPI calculator component for claim-level financial metrics."""

from typing import Any

from app.observability import described_component as component

_WRITE_OFF_NATURES = frozenset({"write-off", "contractual"})
_WRITE_OFF_TYPES = frozenset({"write-off", "contractual"})


@component
class KPICalculatorNode:
    """Compute claim-level KPIs from aggregated service payment data.

    Calculates:
      - accounts_receivable: billed − allowed, floored at 0, rounded to 2dp.
      - revenue_recollection_rate: ((billed − denied) / billed) × 100,
        clamped 0–100, rounded to 4dp.
      - write_off_ratio: healthcare write-off as a percentage of billed,
        rounded to 4dp.

    Pure computation — no external calls, no mutation of unrelated fields.
    """

    @component.output_types(enriched_claim=dict[str, Any])
    def run(self, frontend_output: dict[str, Any]) -> dict[str, Any]:
        """Calculate claim-level KPIs from service payment data.

        This is a synchronous stub. Use run_async() for actual execution.

        Raises:
            NotImplementedError: Always. Use run_async() instead.

        """
        raise NotImplementedError(
            "KPICalculatorNode only supports async execution. Use run_async() instead."
        )

    @component.output_types(enriched_claim=dict[str, Any])
    async def run_async(self, frontend_output: dict[str, Any]) -> dict[str, Any]:
        """Enrich the frontend claim output with financial KPIs.

        Args:
            frontend_output: Claim dict produced by FrontendTransformNode.

        Returns:
            Dictionary with the enriched claim under the ``enriched_claim`` key.

        """
        services: list[dict[str, Any]] = frontend_output.get("services", [])

        total_billed = 0.0
        total_allowed = 0.0
        total_denied = 0.0
        total_paid = 0.0
        total_adjustments = 0.0

        for service in services:
            payment: dict[str, Any] = service.get("payment", {})
            total_billed += float(payment.get("billed_amount", 0) or 0)
            total_allowed += float(payment.get("allowed_amount", 0) or 0)
            total_denied += float(payment.get("denied_amount", 0) or 0)
            total_paid += float(payment.get("paid_amount", 0) or 0)

            for adj in service.get("adjustments", []):
                nature = adj.get("nature", "")
                adj_type = adj.get("type", "")
                if nature in _WRITE_OFF_NATURES or adj_type in _WRITE_OFF_TYPES:
                    total_adjustments += float(adj.get("amount", 0) or 0)

        # accounts_receivable: billed − allowed, floored at 0
        ar = total_billed - total_allowed
        frontend_output["accounts_receivable"] = round(max(ar, 0), 2)

        # revenue_recollection_rate: ((billed − denied) / billed) × 100
        if total_billed == 0:
            frontend_output["revenue_recollection_rate"] = 0.0
        else:
            rate = ((total_billed - total_denied) / total_billed) * 100
            rate = max(0.0, min(rate, 100.0))
            frontend_output["revenue_recollection_rate"] = round(rate, 4)

        # write_off_ratio: healthcare write-off as % of billed
        if total_billed == 0:
            frontend_output["write_off_ratio"] = 0.0
        else:
            if total_allowed > 0:
                total_write_offs = total_billed - total_allowed
            else:
                total_write_offs = total_billed - total_paid
            total_write_offs += total_adjustments
            frontend_output["write_off_ratio"] = round(
                (total_write_offs / total_billed) * 100, 4
            )

        return {"enriched_claim": frontend_output}
