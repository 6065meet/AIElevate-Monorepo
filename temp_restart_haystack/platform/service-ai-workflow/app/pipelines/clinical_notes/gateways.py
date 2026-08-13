"""Gateway nodes for clinical note retrieval via SQL and MCP tools."""
import json
from typing import Any

from haystack_integrations.tools.mcp import MCPTool, StreamableHttpServerInfo
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.observability import described_component as component
from app.services.feature_flag_service import feature_flag_service

logger = setup_logging()
PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY = (
    "release-ai-11730-process-single-claim-enhanced"
)


@component
class ClinicalNoteMetadataRetrieverNode:
    """Retrieve clinical image metadata from dbo.patient_images via SQL.

    Queries the patient_images table for all records associated with the
    given encounter ID.
    Inputs:
        enc_id: Encounter identifier.
        connection_id: Database connection identifier for SQL access.
    Outputs:
        image_records: List of metadata dicts
        (enc_id, image_id, create_timestamp, image_filepath, …).
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialise with an optional data service client."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(image_records=list[dict[str, Any]])
    def run(self, enc_id: str, connection_id: str) -> dict[str, Any]:
        """Sync wrapper — only async execution is supported."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(image_records=list[dict[str, Any]])
    async def run_async(
        self,
        enc_id: str,
        connection_id: str,
    ) -> dict[str, Any]:
        """Query patient_images for all image metadata records (async).

        Args:
            enc_id: Encounter ID to filter on.
            connection_id: SQL connection identifier.

        Returns:
            Dict with ``image_records`` list.  Empty list on error or when the
            feature flag is disabled.

        """
        # Guard checks: disabled flag or empty input
        is_enabled = feature_flag_service.is_enabled(
            PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY, default=False
        )
        if not is_enabled or not enc_id:
            if not is_enabled:
                logger.debug(
                    f"Feature flag {PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY} disabled "
                    "- skipping metadata retrieval",
                    extra={"enc_id": enc_id},
                )
            elif not enc_id:
                logger.warning("ClinicalNoteMetadataRetrieverNode: enc_id is empty")
            return {"image_records": []}

        # Check if the encounter exists in dbo.patient
        try:
            patient_check_sql = (
                f"SELECT 1 FROM dbo.patient_images WHERE enc_id = '{enc_id}'"
            )
            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=patient_check_sql,
            )
            rows = result.get("rows", [])
            if not rows:
                logger.warning(
                    f"Encounter {enc_id} does not exist in dbo.patient. "
                    "Skipping clinical notes retrieval.",
                    extra={"enc_id": enc_id, "connection_id": connection_id},
                )
                return {"image_records": []}
        except Exception as exc:
            logger.warning(
                f"Failed to verify in dbo.patient table for enc_id={enc_id}: {exc}",
                extra={"enc_id": enc_id, "connection_id": connection_id},
                exc_info=True,
            )
            # On error, we choose to skip retrieval to avoid downstream failures
            return {"image_records": []}

        logger.info(
            f"Retrieving clinical image metadata for enc_id={enc_id}",
            extra={"enc_id": enc_id, "connection_id": connection_id},
        )
        try:
            # Query all image records for the encounter (no file type filter)
            sql = f"""
    SELECT
        t.enc_id,
        t.image_id,
        t.create_timestamp,
        t.image_file AS image_filepath,
        t.person_id,
        t.image_desc
    FROM dbo.patient_images t
    WHERE t.enc_id = '{enc_id}'
    ORDER BY t.create_timestamp DESC
    """
            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )
            rows = result.get("rows", [])
            logger.info(
                f"Retrieved {len(rows)} image records for enc_id={enc_id}",
                extra={"enc_id": enc_id, "record_count": len(rows)},
            )
            return {"image_records": rows}
        except Exception as exc:
            logger.warning(
                f"Clinical note metadata retrieval failed for enc_id={enc_id}: {exc}",
                extra={"enc_id": enc_id, "connection_id": connection_id},
                exc_info=True,
            )
            # Return empty list to avoid breaking the broader pipeline
            return {"image_records": []}


@component
class ClinicalNoteContentRetrieverNode:
    """Fetch file content from an SMB share via the retrieve_smb_file MCP tool.

    For every image record returned by ClinicalNoteMetadataRetrieverNode this
    node calls the ``retrieve_smb_file`` MCP tool using the ``image_file``
    as the path and the organisation's SMB connection ID.
    The raw ``file_content`` from the MCP response is base64-encoded and
    stored as ``file_content`` in the output record so that the downstream PDF
    extractor node receives a safe string payload.
    Inputs:
        image_records: List of metadata dicts from
        ClinicalNoteMetadataRetrieverNode.
        enc_id: Encounter ID.
        org_id: Organisation ID (used to resolve the SMB connection).
    Outputs:
        clinical_notes: List of enriched dicts — each original metadata record
        augmented with ``file_content`` (base64), ``size_chars``, and
        ``status`` (``"success"`` or ``"failed"``).
    """

    def __init__(
        self,
        mcp_tool: MCPTool | None = None,
        connections_client: ConnectionsServiceClient | None = None,
        data_client: DataServiceClient | None = None,
    ) -> None:
        """Initialise with optional MCP tool and service clients."""
        self.connections_client = connections_client or ConnectionsServiceClient()
        self.data_client = data_client or DataServiceClient()
        mcp_server_url = settings.MCP_SERVER_URL
        if mcp_server_url:
            server_info = StreamableHttpServerInfo(url=mcp_server_url, timeout=300)
            self.mcp_tool = mcp_tool or MCPTool(
                name="retrieve_smb_file",
                server_info=server_info,
                description="Retrieve a clinical PDF from an SMB share.",
            )
            self._mcp_configured = True
        else:
            self.mcp_tool = None  # type: ignore[assignment]
            self._mcp_configured = False

    @component.output_types(clinical_notes=list[dict[str, Any]])
    def run(
        self,
        image_records: list[dict[str, Any]],
        enc_id: str,
        org_id: str,
    ) -> dict[str, Any]:
        """Sync wrapper — only async execution is supported."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(clinical_notes=list[dict[str, Any]])
    async def run_async(
        self,
        image_records: list[dict[str, Any]],
        enc_id: str,
        org_id: str,
    ) -> dict[str, Any]:
        """Fetch content for every image record via the SMB MCP tool (async).

        Args:
            image_records: Metadata records from
            ClinicalNoteMetadataRetrieverNode.
            enc_id: Encounter ID.
            org_id: Organisation ID used to resolve the SMB connection.

        Returns:
            Dict with ``clinical_notes`` list.

        """
        # Guard checks: empty input, disabled flag, or missing configuration
        is_enabled = feature_flag_service.is_enabled(
            PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY, default=False
        )
        if not image_records or not is_enabled or not self._mcp_configured:
            if image_records and not is_enabled:
                logger.debug(
                    f"Feature flag {PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY} disabled "
                    "- skipping content retrieval",
                    extra={"enc_id": enc_id, "org_id": org_id},
                )
            elif image_records and not self._mcp_configured:
                logger.warning(
                    "MCP_SERVER_URL not configured — skipping SMB content retrieval",
                    extra={"enc_id": enc_id, "org_id": org_id},
                )
            return {"clinical_notes": []}

        # Resolve the organisation's SMB (and SQL) connection IDs
        conn_smb_id, conn_sql_id = await self._get_connections_for_org(org_id)
        if not conn_smb_id:
            logger.warning(
                f"No SMB connection found for org_id={org_id}",
                extra={"org_id": org_id, "enc_id": enc_id},
            )
            return {"clinical_notes": []}

        clinical_notes: list[dict[str, Any]] = []

        for record in image_records:
            image_id = record.get("image_id")
            image_filepath = record.get("image_filepath", "")
            logger.info(
                "Preparing to call MCP retrieve_smb_file",
                extra={
                    "encounter_id": enc_id,
                    "connection_id": conn_smb_id,
                    "image_filepath": image_filepath,
                    "image_id": image_id,
                    "org_id": org_id,
                },
            )

            if not image_id:
                logger.warning(
                    "Skipping record with missing image_id",
                    extra={"record": record, "enc_id": enc_id, "org_id": org_id},
                )
                continue

            if not image_filepath:
                logger.warning(
                    "Skipping record with missing image_filepath",
                    extra={"record": record, "enc_id": enc_id, "org_id": org_id},
                )
                continue

            try:
                logger.info(
                    "Invoking retrieve_smb_file MCP tool",
                    extra={
                        "connection_id": conn_smb_id,
                        "connection_type": "smb",
                        "image_filepath": image_filepath,
                        "image_id": image_id,
                        "enc_id": enc_id,
                        "org_id": org_id,
                    },
                )

                raw_result = await self.mcp_tool.ainvoke(
                    connection_id=conn_smb_id,
                    path=image_filepath,
                )

                content_data = self._parse_filesystem_result(raw_result)

                if content_data:
                    base64_content = content_data.get("file_content", "")
                    logger.info(
                        "Successfully retrieved file content via MCP",
                        extra={
                            "image_filepath": image_filepath,
                            "image_id": image_id,
                            "connection_id": conn_smb_id,
                            "content_size_chars": len(base64_content),
                            "enc_id": enc_id,
                        },
                    )

                    # Content is already base64-encoded by the MCP tool
                    logger.info(
                        "File content is base64-encoded",
                        extra={
                            "image_filepath": image_filepath,
                            "image_id": image_id,
                            "b64_size": len(base64_content),
                        },
                    )

                    clinical_notes.append(
                        {
                            **record,
                            "_file_content": base64_content,
                            "size_chars": content_data.get("size_chars", 0),
                            "status": "success",
                        }
                    )
                else:
                    logger.warning(
                        "MCP returned empty content",
                        extra={
                            "image_filepath": image_filepath,
                            "image_id": image_id,
                            "connection_id": conn_smb_id,
                        },
                    )
                    clinical_notes.append(
                        {
                            **record,
                            "status": "failed",
                            "error": "Failed to parse MCP response",
                        }
                    )

            except Exception as exc:
                logger.warning(
                    "Failed to retrieve SMB content via MCP",
                    extra={
                        "image_filepath": image_filepath,
                        "image_id": image_id,
                        "connection_id": conn_smb_id,
                        "connection_type": "smb",
                        "error": str(exc),
                        "enc_id": enc_id,
                        "org_id": org_id,
                    },
                    exc_info=True,
                )
                clinical_notes.append(
                    {
                        **record,
                        "status": "failed",
                        "error": str(exc),
                    }
                )

        logger.info(
            "Content retrieval complete",
            extra={
                "enc_id": enc_id,
                "org_id": org_id,
                "total_records": len(clinical_notes),
                "successful": sum(
                    1 for r in clinical_notes if r.get("status") == "success"
                ),
                "failed": sum(1 for r in clinical_notes if r.get("status") == "failed"),
            },
        )

        return {"clinical_notes": clinical_notes}

    async def _get_connections_for_org(
        self,
        org_id: str,
    ) -> tuple[str | None, str | None]:
        """Resolve the SMB and SQL connection IDs for an organisation."""
        try:
            org_doc = await self.data_client.get_doc_properties(
                "organizations", org_id
            )
            if not org_doc:
                return None, None
            props = org_doc.get("properties", {})
            # Look for connection_ids (plural) or connections in the properties
            connection_ids = props.get("connection_ids") or props.get(
                "connections", []
            )
            # If props yielded nothing, check top-level if org_doc is the source
            if not connection_ids:
                connection_ids = org_doc.get("connection_ids") or org_doc.get(
                    "connections", []
                )
            conn_smb_id: str | None = None
            conn_sql_id: str | None = None
            if not connection_ids:
                logger.warning(f"No connection list found for org_id={org_id}")
                return None, None
            for c_id in connection_ids:
                try:
                    conn = await self.connections_client.get_connection(c_id)
                    conn_type = conn.get("type")
                    if conn_type == "smb":
                        conn_smb_id = c_id
                    elif conn_type == "sql":
                        conn_sql_id = c_id
                except Exception as exc:
                    logger.debug(
                        f"Failed to fetch connection details for {c_id}: {exc}"
                    )
            logger.info(
                f"Resolved connections for org={org_id}",
                extra={
                    "org_id": org_id,
                    "smb_connection_id": conn_smb_id,
                    "sql_connection_id": conn_sql_id,
                },
            )
            return conn_smb_id, conn_sql_id
        except Exception as exc:
            logger.warning(
                f"Failed to fetch connections for org_id={org_id}: {exc}",
                extra={"org_id": org_id},
                exc_info=True,
            )
            return None, None

    def _parse_filesystem_result(self, raw_result: Any) -> dict[str, Any] | None:
        """Parse a raw MCP tool result into a normalised dict.

        Expects a dictionary containing a 'result' key with the payload.
        """
        if not isinstance(raw_result, dict):
            return None
        result = raw_result.get("result")
        return result if isinstance(result, dict) else None
