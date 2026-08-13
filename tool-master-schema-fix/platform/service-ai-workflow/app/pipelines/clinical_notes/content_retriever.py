"""Clinical note content retrieval node."""

from typing import Any

from haystack_integrations.tools.mcp import MCPTool, StreamableHttpServerInfo
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.observability import described_component as component
from app.pipelines.clinical_notes import (
    PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY,
)
from app.services.feature_flag_service import feature_flag_service
from app.utils.source_connection_resolver import SourceConnectionResolver
from app.utils.source_mapping_definitions import SourceMappingDefinitionLoader

logger = setup_logging()


@component
class ClinicalNoteContentRetrieverNode:
    """Fetch file content from an SMB share via the retrieve_smb_file MCP tool.

    For every image record returned by ClinicalNoteMetadataRetrieverNode this
    node calls the ``retrieve_smb_file`` MCP tool using the ``image_filepath``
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
        source_connection_resolver: SourceConnectionResolver | None = None,
        mapping_loader: SourceMappingDefinitionLoader | None = None,
    ) -> None:
        """Initialise with optional MCP tool and service clients."""
        self.connections_client = connections_client or ConnectionsServiceClient()
        self.data_client = data_client or DataServiceClient()
        self.source_connection_resolver = (
            source_connection_resolver
            or SourceConnectionResolver(
                data_client=self.data_client,
                connections_client=self.connections_client,
            )
        )
        self.mapping_loader = mapping_loader or SourceMappingDefinitionLoader(
            data_client=self.data_client
        )
        mcp_server_url = settings.MCP_SERVER_URL
        if mcp_server_url:
            server_info = StreamableHttpServerInfo(url=mcp_server_url, timeout=300)
            self.mcp_tool = mcp_tool or MCPTool(
                name="retrieve_smb_file",
                server_info=server_info,
                description="Retrieve a clinical PDF from an SMB share.",
                outputs_to_state={"structured_content": {}},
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
        # Validation and Configuration Checks
        is_ff_enabled = await feature_flag_service.is_enabled(
            PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY, default=False
        )
        if not image_records:
            return {"clinical_notes": []}

        if not is_ff_enabled or not self._mcp_configured:
            if not is_ff_enabled:
                logger.debug(
                    f"Feature flag {PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY} disabled "
                    "- skipping content retrieval",
                    extra={"enc_id": enc_id, "org_id": org_id},
                )
            else:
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
            image_filepath = record.get("image_path") or record.get(
                "image_filepath", ""
            )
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
                    "Skipping record with missing image_filepath "
                    "(both path and file columns)",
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

                content_data = await self.mcp_tool.ainvoke(
                    connection_id=conn_smb_id,
                    path=image_filepath,
                )

                if content_data:
                    raw_content = content_data.get("file_content", "")
                    logger.info(
                        "Successfully retrieved file content via MCP",
                        extra={
                            "image_filepath": image_filepath,
                            "image_id": image_id,
                            "connection_id": conn_smb_id,
                            "content_size_chars": len(raw_content),
                            "enc_id": enc_id,
                        },
                    )

                    # Base64-encode so the PDF extractor node receives a safe string
                    encoded_content = raw_content

                    logger.info(
                        "Successfully encoded file",
                        extra={
                            "image_filepath": image_filepath,
                            "image_id": image_id,
                            "b64_size": len(encoded_content),
                        },
                    )

                    clinical_notes.append(
                        {
                            **record,
                            "_file_content": encoded_content,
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

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------
    async def _get_connections_for_org(
        self,
        org_id: str,
    ) -> tuple[str | None, str | None]:
        """Resolve the SMB and SQL connection IDs for an organisation.

        Returns:
            Tuple of ``(smb_connection_id, sql_connection_id)``.

        """
        try:
            ehr_vendor_id = await self.source_connection_resolver.get_ehr_vendor_id(
                org_id
            )
            mapping = await self.mapping_loader.get_org_field_mapping(
                org_id,
                ehr_vendor_id,
            )
            lookup_definition = await self.mapping_loader.get_ehr_lookup_definition(
                mapping.ehr_vendor_id
            )
            conn_smb_id = await self.source_connection_resolver.resolve_connection_id(
                org_id=org_id,
                lookup_definition=lookup_definition,
                role_name="clinical_smb",
            )
            conn_sql_id = await self.source_connection_resolver.resolve_connection_id(
                org_id=org_id,
                lookup_definition=lookup_definition,
                role_name="primary_sql",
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
            logger.error(
                f"Failed to resolve source mapping connections for org_id={org_id}: "
                f"{exc}",
                extra={"org_id": org_id},
                exc_info=True,
            )
            return await self._legacy_get_connections_for_org(org_id)

    async def _legacy_get_connections_for_org(
        self,
        org_id: str,
    ) -> tuple[str | None, str | None]:
        """Resolve SMB and SQL connection IDs from organization connection_ids."""
        try:
            org_doc = await self.data_client.get_doc_properties("organizations", org_id)
            if not org_doc:
                return None, None
            props = org_doc.get("properties", {})
            connection_ids = props.get("connection_ids") or props.get("connections", [])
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
            return conn_smb_id, conn_sql_id
        except Exception as exc:
            logger.error(
                f"Failed to fetch connections for org_id={org_id}: {exc}",
                extra={"org_id": org_id},
                exc_info=True,
            )
            return None, None
