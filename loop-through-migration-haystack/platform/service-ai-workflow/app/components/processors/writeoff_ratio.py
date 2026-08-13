"""Pure Python component to compute write-off ratios from search results."""

from typing import Any

from haystack import component


@component
class WriteoffComputeNode:
    """Takes raw search results and computes write_off_ratio per document.

    Output:
      {
        "writeoff_ratios": {
          "<doc_id>": <write_off_ratio_float>,
          ...
        }
      }
    """

    @component.output_types(writeoff_ratios=dict[str, float])
    def run(self, es_response: dict[str, Any]) -> dict[str, Any]:
        """Compute write-off ratios from search response."""
        hits = es_response.get("hits", {}).get("hits", []) or []
        writeoff_ratios: dict[str, float] = {}

        for hit in hits:
            doc_id = hit.get("_id")
            if not doc_id:
                # Skip malformed hits without an ID
                continue

            source = hit.get("_source", {}) or {}
            services = source.get("services") or []
            if not services:
                writeoff_ratios[doc_id] = 0.0
                continue

            total_billed = 0.0
            total_paid = 0.0
            total_allowed = 0.0
            total_adjustments = 0.0

            for service in services:
                payment = service.get("payment") or {}
                billed = float(payment.get("billed_amount") or 0.0)
                paid = float(payment.get("paid_amount") or 0.0)
                allowed = float(payment.get("allowed_amount") or 0.0)

                total_billed += billed
                total_paid += paid
                total_allowed += allowed

                adjustments = service.get("adjustments") or []
                if adjustments:
                    # Sum only write-off / contractual adjustments
                    total_adjustments += sum(
                        float(adj.get("amount") or 0.0)
                        for adj in adjustments
                        if (adj.get("nature") or "") in ("write-off", "contractual")
                        or (adj.get("type") or "") in ("write-off", "contractual")
                    )

            if total_billed <= 0:
                writeoff_ratio = 0.0
            else:
                if total_allowed > 0:
                    base_write_offs = total_billed - total_allowed
                else:
                    base_write_offs = total_billed - total_paid

                total_write_offs = base_write_offs + total_adjustments
                writeoff_ratio = round((total_write_offs / total_billed) * 100, 4)

            writeoff_ratios[doc_id] = writeoff_ratio

        return {"writeoff_ratios": writeoff_ratios}
