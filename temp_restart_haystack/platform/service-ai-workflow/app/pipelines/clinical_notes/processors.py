"""Processor nodes for clinical note text extraction."""
import json
from typing import Any

from haystack_integrations.tools.mcp import MCPTool, StreamableHttpServerInfo
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.observability import described_component as component
from app.pipelines.clinical_notes import PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY
from app.services.feature_flag_service import feature_flag_service

logger = setup_logging()


@component
class ClinicalNoteTextExtractorNode:
    """Extract clean text from PDF files via the read_pdf_text MCP tool.

    Receives the base64-encoded file content produced by
    ClinicalNoteContentRetrieverNode and calls ``read_pdf_text`` for each
    successful record to produce ``extracted_text``.
    Inputs:
        clinical_notes: List of enriched records from
        ClinicalNoteContentRetrieverNode.
    Outputs:
        clinical_notes: The same list, with ``extracted_text`` and
        ``text_extraction_status`` added to each record.
    """

    def __init__(self, mcp_tool: MCPTool | None = None) -> None:
        """Initialise with an optional PDF MCP tool."""
        mcp_server_url = settings.MCP_SERVER_URL
        if mcp_server_url:
            server_info = StreamableHttpServerInfo(url=mcp_server_url, timeout=300)
            self.mcp_tool = mcp_tool or MCPTool(
                name="read_pdf_text",
                server_info=server_info,
                description="Extract text from a base64-encoded PDF via MCP.",
            )
            self._mcp_configured = True
        else:
            self.mcp_tool = None  # type: ignore[assignment]
            self._mcp_configured = False

    @component.output_types(clinical_notes=list[dict[str, Any]])
    def run(self, clinical_notes: list[dict[str, Any]]) -> dict[str, Any]:
        """Sync wrapper — only async execution is supported."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(clinical_notes=list[dict[str, Any]])
    async def run_async(
        self,
        clinical_notes: list[dict[str, Any]],
    ) -> dict[str, Any]:
        """Extract text from each PDF record's base64 content (async).

        Args:
            clinical_notes: Records with ``file_content`` (base64) and
            ``status == "success"`` to be processed.

        Returns:
            Dict with ``clinical_notes`` list enriched with
            ``extracted_text`` and ``text_extraction_status``.

        """
        # Guard checks: empty list, disabled flag, or missing configuration
        if not clinical_notes:
            return {"clinical_notes": []}

        is_enabled = feature_flag_service.is_enabled(
            PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY, default=False
        )
        if not is_enabled or not self._mcp_configured:
            if not is_enabled:
                logger.debug(
                    f"Feature flag {PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY} disabled "
                    "- skipping text extraction",
                    extra={"record_count": len(clinical_notes)},
                )
            else:
                logger.warning(
                    "MCP_SERVER_URL not configured — skipping PDF text extraction",
                )
            return {"clinical_notes": self._clean_records(clinical_notes)}

        enriched: list[dict[str, Any]] = []

        for record in clinical_notes:
            content = record.get("_file_content") or record.get("file_content")
            image_filepath = record.get("image_filepath") or record.get("image_id")
            image_id = record.get("image_id")

            # Skip failed records or those with no content
            if not content or record.get("status") != "success":
                new_record = {**record}
                new_record.pop("_file_content", None)
                new_record.pop("file_content", None)
                enriched.append(new_record)
                continue

            try:
                logger.info(
                    "Invoking read_pdf_text MCP tool",
                    extra={
                        "image_filepath": image_filepath,
                        "image_id": image_id,
                        "content_size": len(content) if content else 0,
                    },
                )

                raw_result = await self.mcp_tool.ainvoke(pdf_base64=str(content))
                pdf_data = self._parse_pdf_result(raw_result)

                if pdf_data:
                    extracted_text = pdf_data.get("combined_text", "")
                    pages_text = pdf_data.get("pages_text", [])
                    logger.info(
                        "PDF text extraction successful",
                        extra={
                            "image_filepath": image_filepath,
                            "image_id": image_id,
                            "extracted_text_preview": extracted_text[:200],
                            "pages_count": len(pages_text),
                        },
                    )
                    new_record = {**record}
                    new_record.pop("_file_content", None)
                    new_record.pop("file_content", None)
                    new_record.update(
                        {
                            "extracted_text": extracted_text,
                            "pages_text": pages_text,
                            "text_extraction_status": "success",
                        }
                    )
                    enriched.append(new_record)
                else:
                    logger.warning(
                        "Failed to parse PDF MCP response",
                        extra={"image_filepath": image_filepath, "image_id": image_id},
                    )
                    new_record = {**record}
                    new_record.pop("_file_content", None)
                    new_record.pop("file_content", None)
                    new_record.update(
                        {
                            "text_extraction_status": "failed",
                            "text_extraction_error": "Failed to parse PDF response",
                        }
                    )
                    enriched.append(new_record)

            except Exception as exc:
                logger.warning(
                    "PDF text extraction failed",
                    extra={
                        "image_filepath": image_filepath,
                        "image_id": image_id,
                        "error": str(exc),
                    },
                    exc_info=True,
                )
                new_record = {**record}
                new_record.pop("_file_content", None)
                new_record.pop("file_content", None)
                new_record.update(
                    {
                        "text_extraction_status": "failed",
                        "text_extraction_error": str(exc),
                    }
                )
                enriched.append(new_record)

        return {"clinical_notes": enriched}

    def _parse_pdf_result(self, raw_result: Any) -> dict[str, Any] | None:
        """Parse a raw ``read_pdf_text`` MCP result.

        Expects a dictionary containing a 'result' key with the payload.
        """
        if not isinstance(raw_result, dict):
            return None
        result = raw_result.get("result")
        return result if isinstance(result, dict) else None

    def _clean_records(self, records: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """Remove internal fields from records before returning."""
        for record in records:
            record.pop("_file_content", None)
            record.pop("file_content", None)
        return records
