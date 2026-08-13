"""837 reconstruction component for master schema.

This module now owns only the orchestration component that combines the
preformatted claim-header, subscriber, and service-line helpers into a final
837 payload. The lower-level segment builders live in adjacent x837 helper
modules so the reconstructor itself stays small and readable.
"""

from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

from .x837_claim import format_billing_provider_segment, generate_claim_header_from_json
from .x837_service_lines import create_all_service_lines
from .x837_subscriber import format_subscriber_segment

logger = setup_logging()


@component
class X837ReconstructorNode:
    """Reconstruct original 837 claim file format from claim data.

    This component takes the raw loop data from Stage 2 retrievers and
    reconstructs the 837 EDI claim format segments including billing provider,
    subscriber, claim header, and service lines.
    """

    @component.output_types(loop2000s=str, original_837=str)
    def run(
        self, loop_2300_2000a: list[dict], loop_2400: list[dict], loop_2000b: list[dict]
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(loop2000s=str, original_837=str)
    async def run_async(
        self,
        loop_2300_2000a: list[dict],
        loop_2400: list[dict],
        loop_2000b: list[dict],
    ) -> dict[str, Any]:
        """Reconstruct 837 claim format from loop data.

        Args:
            loop_2300_2000a: Loop 2300 and 2000A data from retriever.
            loop_2400: Loop 2400 (service line) data from retriever.
            loop_2000b: Loop 2000B (subscriber) data from retriever.

        Returns:
            Dictionary with:
                - loop2000s: Combined billing provider and subscriber segments
                - original_837: Full reconstructed 837 claim segments

        """
        logger.info("Reconstructing 837 claim format")

        try:
            # Generate claim header from loop 2300
            loop2300 = generate_claim_header_from_json(loop_2300_2000a)

            # Generate all service lines from loop 2400
            loop2400_lines = create_all_service_lines(loop_2400)

            # Generate billing provider segment from loop 2300/2000A
            loop2000A = format_billing_provider_segment(loop_2300_2000a)

            # Generate subscriber segment from loop 2000B
            loop2000B = format_subscriber_segment(loop_2000b)

            # Append service lines to claim header
            for line_item in loop2400_lines:
                loop2300 += line_item

            # Combine 2000A and 2000B segments
            loop2000s = loop2000A + loop2000B

            logger.info(
                f"837 reconstruction complete: {len(loop2400_lines)} service lines"
            )

            return {
                "loop2000s": loop2000s,
                "original_837": loop2300,
            }
        except Exception as e:
            logger.error(f"837 reconstruction failed: {e}")
            raise RuntimeError(f"837 reconstruction failed: {e}") from e
