"""Haystack component for Clinical Images retrieval.

Given a list of encounter IDs, this component:

1. Queries ``dbo.patient_images`` (SQL) to fetch image metadata.
2. Downloads each PDF from Azure Blob Storage.
3. Extracts text from each PDF via an MCP ``read_pdf_text`` tool call.

No LLM is involved.  The raw extracted text is forwarded as-is so that
downstream components (e.g. ``ClaimAnalysisComponent``) can reason over it.

Example usage::

    component = ClinicalImagesComponent()
    result = component.run(enc_ids=["12345", "67890"])
    for img in result["result"].images:
        print(img.image_id, img.status, len(img.extracted_text))
"""

from __future__ import annotations

import logging
import os

from haystack import component

from .models import ClinicalImage, ClinicalImagesResult, ClinicalImagesStats
from .utils import (
    extract_pdf_text_from_url,
    initialize_mcp_session,
    query_image_ids_from_sql,
)

logger = logging.getLogger(__name__)

_DEFAULT_BLOB_TEMPLATE = (
    "https://lucsa.blob.core.windows.net/nextgen-claim-pdf/{image_id}.pdf"
    "?sp=r&st=2025-12-05T07:22:16Z&se=2026-12-05T15:37:16Z"
    "&spr=https&sv=2024-11-04&sr=c"
    "&sig=9PQFx6562uiP%2BDRaWsJJcOCsEypApGRs7iAsfYTx0XI%3D"
)


@component
class ClinicalImagesComponent:
    """Retrieve and extract text from clinical PDF images for a list of encounter IDs.

    This is a pure data-retrieval component — it performs no LLM inference.
    It is intended to sit early in a claim-analysis pipeline so that downstream
    LLM components receive pre-extracted clinical text rather than raw PDF bytes.

    Attributes:
        mcp_url: URL of the MCP server hosting the ``read_pdf_text`` tool.
        blob_url_template: Azure Blob URL template with ``{image_id}`` placeholder.
    """

    def __init__(
        self,
        mcp_url: str | None = None,
        blob_url_template: str | None = None,
    ) -> None:
        """Initialise the component.

        Args:
            mcp_url: MCP server URL.  Defaults to ``MCP_URL`` env var, then
                ``http://localhost:8000/mcp``.
            blob_url_template: Azure Blob URL template containing ``{image_id}``.
                Defaults to ``AZURE_BLOB_URL_TEMPLATE`` env var, then the
                built-in production template.
        """
        self.mcp_url: str = (
            mcp_url
            or os.getenv("MCP_URL", "http://localhost:8000/mcp")
        )
        self.blob_url_template: str = (
            blob_url_template
            or os.getenv("AZURE_BLOB_URL_TEMPLATE", _DEFAULT_BLOB_TEMPLATE)
        )

    @component.output_types(result=ClinicalImagesResult)
    def run(self, enc_ids: list[str]) -> dict[str, ClinicalImagesResult]:
        """Fetch and extract clinical image text for the given encounter IDs.

        Args:
            enc_ids: List of encounter IDs to look up.  Duplicates and empty
                strings are silently removed.

        Returns:
            Dictionary with a single ``"result"`` key containing a
            :class:`ClinicalImagesResult`.

        Raises:
            RuntimeError: If the MCP session cannot be established when image
                records exist to process.
        """
        # 1. Normalise enc_ids
        enc_ids = sorted({str(e).strip() for e in enc_ids if e and str(e).strip()})
        logger.info(f"ClinicalImagesComponent: processing {len(enc_ids)} enc_id(s)")

        _no_data = lambda msg: {
            "result": ClinicalImagesResult(
                images=[],
                stats=ClinicalImagesStats(
                    enc_ids_requested=len(enc_ids),
                    image_records_found=0,
                ),
                status="no_data",
                message=msg,
            )
        }

        if not enc_ids:
            return _no_data("No enc_ids provided.")

        # 2. SQL lookup
        image_records = query_image_ids_from_sql(enc_ids)
        if not image_records:
            return _no_data(f"No image records found in patient_images for {len(enc_ids)} enc_id(s).")

        logger.info(f"Found {len(image_records)} image record(s); initialising MCP session at {self.mcp_url}")

        # 3. MCP session
        session_info = initialize_mcp_session(self.mcp_url)
        if not session_info:
            raise RuntimeError(
                f"Failed to initialise MCP session at {self.mcp_url}. "
                "Ensure the MCP server is running and MCP_URL is correct."
            )

        # 4. Process each image record
        images: list[ClinicalImage] = []
        extracted_count = 0
        failed_count = 0

        for record in image_records:
            image_id = record.get("image_id")
            if not image_id:
                logger.warning(f"Skipping record with missing image_id: {record}")
                continue

            image_id_lower = image_id.lower()
            pdf_url = self.blob_url_template.format(image_id=image_id_lower)

            logger.info(
                f"Processing image {image_id_lower} "
                f"({extracted_count + failed_count + 1}/{len(image_records)})"
            )

            extraction = extract_pdf_text_from_url(pdf_url, session_info)

            if extraction.get("success"):
                images.append(ClinicalImage(
                    enc_id=record["enc_id"],
                    image_id=image_id_lower,
                    image_desc=record.get("image_desc", ""),
                    pdf_url=pdf_url,
                    extracted_text=extraction.get("extracted_text", ""),
                    total_pages=extraction.get("total_pages", 0),
                    status="success",
                    error=None,
                    create_timestamp=record.get("create_timestamp"),
                    person_id=record.get("person_id"),
                ))
                extracted_count += 1
                logger.info(
                    f"  ✓ {image_id_lower}: extracted "
                    f"{len(extraction.get('extracted_text', '')):,} chars"
                )
            else:
                images.append(ClinicalImage(
                    enc_id=record["enc_id"],
                    image_id=image_id_lower,
                    image_desc=record.get("image_desc", ""),
                    pdf_url=pdf_url,
                    extracted_text="",
                    status="failed",
                    error=extraction.get("error", "Unknown error"),
                    create_timestamp=record.get("create_timestamp"),
                    person_id=record.get("person_id"),
                ))
                failed_count += 1
                logger.warning(f"  ✗ {image_id_lower}: {extraction.get('error')}")

        # 5. Determine aggregate status
        if extracted_count > 0 and failed_count == 0:
            agg_status = "success"
        elif extracted_count > 0:
            agg_status = "partial"
        elif failed_count > 0:
            agg_status = "failed"
        else:
            agg_status = "no_data"

        stats = ClinicalImagesStats(
            enc_ids_requested=len(enc_ids),
            image_records_found=len(image_records),
            pdfs_attempted=extracted_count + failed_count,
            pdfs_extracted=extracted_count,
            pdfs_failed=failed_count,
        )

        logger.info(
            f"ClinicalImagesComponent complete — "
            f"extracted: {extracted_count}, failed: {failed_count}, status: {agg_status}"
        )

        return {
            "result": ClinicalImagesResult(
                images=images,
                stats=stats,
                status=agg_status,
                message=(
                    f"Extracted text from {extracted_count}/{len(image_records)} PDFs."
                ),
            )
        }

    @component.output_types(result=ClinicalImagesResult)
    async def run_async(self, enc_ids: list[str]) -> dict[str, ClinicalImagesResult]:
        """Async wrapper — delegates to synchronous :meth:`run`.

        All I/O (SQL + HTTP) is currently blocking.  Replace with async
        equivalents (``asyncpg``, ``httpx``) for true concurrency.

        Args:
            enc_ids: List of encounter IDs.

        Returns:
            Same as :meth:`run`.
        """
        return self.run(enc_ids=enc_ids)
