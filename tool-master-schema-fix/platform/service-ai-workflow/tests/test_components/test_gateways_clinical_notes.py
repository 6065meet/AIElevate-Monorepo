"""Tests for the clinical notes gateway nodes.

Covers:
- ClinicalNoteMetadataRetrieverNode  (SQL path)
- ClinicalNoteContentRetrieverNode   (SMB / MCP path)
- ClinicalNoteTextExtractorNode      (PDF text extraction via MCP)
"""

import asyncio
from unittest.mock import AsyncMock, MagicMock, call, patch

import pytest

from app.pipelines.clinical_notes import (
    PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY,
    ClinicalNoteContentRetrieverNode,
    ClinicalNoteMetadataRetrieverNode,
    ClinicalNoteTextExtractorNode,
)
from app.utils.schema_query_builder import SchemaQueryBuilder

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

# Paths for patching
METADATA_RETRIEVER_PATH = "app.pipelines.clinical_notes.metadata_retriever"
CONTENT_RETRIEVER_PATH = "app.pipelines.clinical_notes.content_retriever"
TEXT_EXTRACTOR_PATH = "app.pipelines.clinical_notes.text_extractor"


def _safe_metadata_retriever_init(self, data_client=None):
    """Test-local init that avoids Haystack/super() constructor issues."""
    self.data_client = data_client or MagicMock()
    self.query_builder = SchemaQueryBuilder()


def _enabled_flag():
    """Return a MagicMock that reports the feature flag as enabled."""
    mock = MagicMock()
    mock.is_enabled = AsyncMock(return_value=True)
    return mock


def _disabled_flag():
    """Return a MagicMock that reports the feature flag as disabled."""
    mock = MagicMock()
    mock.is_enabled = AsyncMock(return_value=False)
    return mock


# ---------------------------------------------------------------------------
# ClinicalNoteMetadataRetrieverNode
# ---------------------------------------------------------------------------


class TestClinicalNoteMetadataRetrieverNode:
    """Tests for the SQL-backed metadata retriever."""

    @pytest.fixture(autouse=True)
    def _patch_constructor(self, monkeypatch):
        """Patch constructor so tests can instantiate the component reliably."""
        monkeypatch.setattr(
            ClinicalNoteMetadataRetrieverNode,
            "__init__",
            _safe_metadata_retriever_init,
        )

    def test_run_sync_raises(self):
        """Sync run() must raise NotImplementedError."""
        node = ClinicalNoteMetadataRetrieverNode(data_client=MagicMock())
        with pytest.raises(NotImplementedError):
            node.run(enc_id="E1", connection_id="CONN")

    def test_feature_flag_disabled_returns_empty(self):
        """When the feature flag is off the node returns an empty list."""
        node = ClinicalNoteMetadataRetrieverNode(data_client=MagicMock())
        with patch(
            f"{METADATA_RETRIEVER_PATH}.feature_flag_service", _disabled_flag()
        ) as mock_flag:
            result = asyncio.run(node.run_async(enc_id="E1", connection_id="CONN"))
        mock_flag.is_enabled.assert_called_once_with(
            PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY, default=False
        )
        assert result == {"image_records": []}

    def test_empty_enc_id_returns_empty(self):
        """When enc_id is empty the node short-circuits and returns an empty list."""
        node = ClinicalNoteMetadataRetrieverNode(data_client=MagicMock())
        with patch(f"{METADATA_RETRIEVER_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(node.run_async(enc_id="", connection_id="CONN"))
        assert result == {"image_records": []}

    def test_successful_metadata_retrieval(self):
        """Happy-path: rows are returned from the data client."""
        mock_rows = [
            {
                "enc_id": "E1",
                "image_id": "IMG1",
                "image_filepath": "report.pdf",
                "create_timestamp": "2024-01-01",
            },
            {
                "enc_id": "E1",
                "image_id": "IMG2",
                "image_path": "/path/to/labs.pdf",
                "image_filepath": "labs.pdf",
                "create_timestamp": "2024-01-02",
            },
        ]
        data_client = MagicMock()
        # Existence check returns something, then metadata query returns mock_rows
        data_client.execute_sql = AsyncMock(
            side_effect=[{"rows": [{"exists": 1}]}, {"rows": mock_rows}]
        )

        node = ClinicalNoteMetadataRetrieverNode(data_client=data_client)
        with patch(f"{METADATA_RETRIEVER_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(node.run_async(enc_id="E1", connection_id="CONN"))

        assert result == {"image_records": mock_rows}

        # Expect two SQL calls: patient existence check + image query
        assert data_client.execute_sql.call_count == 2
        call_args_list = data_client.execute_sql.call_args_list

        # First call: patient existence check
        first_call = call_args_list[0].kwargs
        assert first_call["connection_id"] == "CONN"
        patient_check_sql = first_call["sql"]
        assert "SELECT 1" in patient_check_sql
        assert "FROM dbo.patient" in patient_check_sql  # Updated table
        assert "enc_id = 'E1'" in patient_check_sql

        # Second call: image metadata query
        second_call = call_args_list[1].kwargs
        assert second_call["connection_id"] == "CONN"
        image_sql = second_call["sql"]
        assert "image_filepath" in image_sql
        assert "dbo.patient_images" in image_sql
        assert "E1" in image_sql

    def test_data_client_exception_returns_empty(self):
        """When the data client raises, return empty list instead of propagating."""
        data_client = MagicMock()
        data_client.execute_sql = AsyncMock(side_effect=RuntimeError("DB error"))

        node = ClinicalNoteMetadataRetrieverNode(data_client=data_client)
        with patch(f"{METADATA_RETRIEVER_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(node.run_async(enc_id="E1", connection_id="CONN"))
        assert result == {"image_records": []}

    def test_multiple_records_returned(self):
        """All image records for an encounter ."""
        mock_rows = [
            {
                "enc_id": "E1",
                "image_id": f"IMG{i}",
                "image_filepath": f"doc{i}.pdf",
            }
            for i in range(5)
        ]
        data_client = MagicMock()
        data_client.execute_sql = AsyncMock(
            side_effect=[{"rows": [{"exists": 1}]}, {"rows": mock_rows}]
        )

        node = ClinicalNoteMetadataRetrieverNode(data_client=data_client)
        with patch(f"{METADATA_RETRIEVER_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(node.run_async(enc_id="E1", connection_id="CONN"))
        assert len(result["image_records"]) == 5


# ---------------------------------------------------------------------------
# ClinicalNoteContentRetrieverNode
# ---------------------------------------------------------------------------


class TestClinicalNoteContentRetrieverNode:
    """Tests for the SMB content retriever via MCP."""

    def _make_node(self, mcp_tool=None, connections_client=None, data_client=None):
        """Build a node with pre-configured, mock dependencies."""
        with patch(f"{CONTENT_RETRIEVER_PATH}.settings") as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp-server"
            node = ClinicalNoteContentRetrieverNode(
                mcp_tool=mcp_tool or MagicMock(),
                connections_client=connections_client or MagicMock(),
                data_client=data_client or MagicMock(),
            )
        return node

    def test_run_sync_raises(self):
        """Sync run() must raise NotImplementedError."""
        node = self._make_node()
        with pytest.raises(NotImplementedError):
            node.run(image_records=[], enc_id="E1", org_id="ORG1")

    def test_feature_flag_disabled_returns_empty(self):
        """Feature-flag off → empty list."""
        node = self._make_node()
        with patch(
            f"{CONTENT_RETRIEVER_PATH}.feature_flag_service", _disabled_flag()
        ) as mock_flag:
            result = asyncio.run(
                node.run_async(
                    image_records=[{"image_id": "IMG1", "image_filepath": "a.pdf"}],
                    enc_id="E1",
                    org_id="ORG1",
                )
            )
        mock_flag.is_enabled.assert_called_once_with(
            PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY, default=False
        )
        assert result == {"clinical_notes": []}

    def test_empty_image_records_returns_empty(self):
        """No image records → empty list without calling MCP."""
        node = self._make_node()
        with patch(f"{CONTENT_RETRIEVER_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(
                node.run_async(image_records=[], enc_id="E1", org_id="ORG1")
            )
        assert result == {"clinical_notes": []}

    def test_mcp_not_configured_returns_empty(self):
        """When MCP_SERVER_URL is unset, the node returns an empty list."""
        with patch(f"{CONTENT_RETRIEVER_PATH}.settings") as mock_settings:
            mock_settings.MCP_SERVER_URL = None
            node = ClinicalNoteContentRetrieverNode(
                connections_client=MagicMock(),
                data_client=MagicMock(),
            )
        with patch(f"{CONTENT_RETRIEVER_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(
                node.run_async(
                    image_records=[{"image_id": "IMG1", "image_filepath": "a.pdf"}],
                    enc_id="E1",
                    org_id="ORG1",
                )
            )
        assert result == {"clinical_notes": []}

    def test_no_smb_connection_returns_empty(self):
        """When no SMB connection is found for the org, return empty."""
        node = self._make_node()
        node._get_connections_for_org = AsyncMock(return_value=(None, None))
        with patch(f"{CONTENT_RETRIEVER_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(
                node.run_async(
                    image_records=[{"image_id": "IMG1", "image_filepath": "a.pdf"}],
                    enc_id="E1",
                    org_id="ORG1",
                )
            )
        assert result == {"clinical_notes": []}

    def test_successful_content_retrieval(self):
        """Happy-path: one PDF record → file_content base64-encoded in output."""
        raw_content = "PDF binary content"
        mcp_tool = MagicMock()
        # ← FIX #1: Return dict directly (outputs_to_state behavior)
        mcp_tool.ainvoke = AsyncMock(
            return_value={"file_content": raw_content, "size_chars": 18}
        )

        node = self._make_node(mcp_tool=mcp_tool)
        node._get_connections_for_org = AsyncMock(return_value=("SMB-1", "SQL-1"))

        records = [
            {
                "enc_id": "E1",
                "image_id": "IMG1",
                "image_filepath": "report.pdf",
            }
        ]

        with patch(f"{CONTENT_RETRIEVER_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(
                node.run_async(image_records=records, enc_id="E1", org_id="ORG1")
            )

        notes = result["clinical_notes"]
        assert len(notes) == 1
        assert notes[0]["status"] == "success"
        assert notes[0]["image_id"] == "IMG1"
        assert notes[0]["_file_content"] == raw_content
        mcp_tool.ainvoke.assert_awaited_once_with(
            connection_id="SMB-1", path="report.pdf"
        )

    def test_multiple_records_per_encounter(self):
        """All records for one encounter are processed independently."""
        mcp_tool = MagicMock()
        # ← FIX #2: Return dict directly
        mcp_tool.ainvoke = AsyncMock(
            return_value={"file_content": "data", "size_chars": 4}
        )

        node = self._make_node(mcp_tool=mcp_tool)
        node._get_connections_for_org = AsyncMock(return_value=("SMB-1", "SQL-1"))

        records = [
            {
                "enc_id": "E1",
                "image_id": f"IMG{i}",
                "image_filepath": f"doc{i}.pdf",
            }
            for i in range(3)
        ]

        with patch(f"{CONTENT_RETRIEVER_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(
                node.run_async(image_records=records, enc_id="E1", org_id="ORG1")
            )

        assert len(result["clinical_notes"]) == 3
        assert mcp_tool.ainvoke.await_count == 3
        expected_calls = [
            call(connection_id="SMB-1", path="doc0.pdf"),
            call(connection_id="SMB-1", path="doc1.pdf"),
            call(connection_id="SMB-1", path="doc2.pdf"),
        ]
        mcp_tool.ainvoke.assert_has_calls(expected_calls, any_order=False)

    def test_all_file_types_processed(self):
        """All records (any file type) are processed."""
        mcp_tool = MagicMock()
        # ← FIX #3: Return dict directly
        mcp_tool.ainvoke = AsyncMock(
            return_value={"file_content": "data", "size_chars": 4}
        )

        node = self._make_node(mcp_tool=mcp_tool)
        node._get_connections_for_org = AsyncMock(return_value=("SMB-1", "SQL-1"))

        records = [
            {
                "enc_id": "E1",
                "image_id": "IMG1",
                "image_filepath": "report.pdf",
            },
            {
                "enc_id": "E1",
                "image_id": "IMG2",
                "image_filepath": "image.jpg",
            },
            {
                "enc_id": "E1",
                "image_id": "IMG3",
                "image_filepath": "doc.PNG",
            },
        ]

        with patch(f"{CONTENT_RETRIEVER_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(
                node.run_async(image_records=records, enc_id="E1", org_id="ORG1")
            )

        assert len(result["clinical_notes"]) == 3
        expected_calls = [
            call(connection_id="SMB-1", path="report.pdf"),
            call(connection_id="SMB-1", path="image.jpg"),
            call(connection_id="SMB-1", path="doc.PNG"),
        ]
        mcp_tool.ainvoke.assert_has_calls(expected_calls, any_order=False)

    def test_missing_image_id_skipped(self):
        """Records without an image_id are safely skipped."""
        node = self._make_node()
        node._get_connections_for_org = AsyncMock(return_value=("SMB-1", "SQL-1"))

        records = [{"enc_id": "E1", "image_filepath": "report.pdf"}]

        with patch(f"{CONTENT_RETRIEVER_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(
                node.run_async(image_records=records, enc_id="E1", org_id="ORG1")
            )
        assert result["clinical_notes"] == []

    def test_missing_image_filepath_skipped(self):
        """Records without an image_filepath are safely skipped."""
        node = self._make_node()
        node._get_connections_for_org = AsyncMock(return_value=("SMB-1", "SQL-1"))

        records = [
            {
                "enc_id": "E1",
                "image_id": "IMG1",
            }
        ]

        with patch(f"{CONTENT_RETRIEVER_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(
                node.run_async(image_records=records, enc_id="E1", org_id="ORG1")
            )
        assert result["clinical_notes"] == []

    def test_mcp_exception_produces_failed_record(self):
        """MCP tool failure adds a 'failed' record instead of crashing."""
        mcp_tool = MagicMock()
        mcp_tool.ainvoke = AsyncMock(side_effect=RuntimeError("MCP down"))

        node = self._make_node(mcp_tool=mcp_tool)
        node._get_connections_for_org = AsyncMock(return_value=("SMB-1", "SQL-1"))

        records = [
            {
                "enc_id": "E1",
                "image_id": "IMG1",
                "image_filepath": "report.pdf",
            }
        ]

        with patch(f"{CONTENT_RETRIEVER_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(
                node.run_async(image_records=records, enc_id="E1", org_id="ORG1")
            )

        notes = result["clinical_notes"]
        assert len(notes) == 1
        assert notes[0]["status"] == "failed"
        assert "MCP down" in notes[0]["error"]

    def test_get_connections_for_org_success(self):
        """_get_connections_for_org correctly resolves SMB and SQL connections."""
        node = self._make_node()
        node.data_client.get_doc_properties = AsyncMock(
            return_value={"properties": {"connection_ids": ["CONN1", "CONN2"]}}
        )
        node.connections_client.get_connection = AsyncMock(
            side_effect=[{"type": "smb", "config": {}}, {"type": "sql", "config": {}}]
        )

        smb_id, sql_id = asyncio.run(node._get_connections_for_org("ORG1"))
        assert smb_id == "CONN1"
        assert sql_id == "CONN2"


# ---------------------------------------------------------------------------
# ClinicalNoteTextExtractorNode
# ---------------------------------------------------------------------------


class TestClinicalNoteTextExtractorNode:
    """Tests for the PDF text extraction node."""

    def _make_node(self, mcp_tool=None):
        with patch(f"{TEXT_EXTRACTOR_PATH}.settings") as mock_settings:
            mock_settings.MCP_SERVER_URL = "http://mcp-server"
            node = ClinicalNoteTextExtractorNode(mcp_tool=mcp_tool or MagicMock())
        return node

    def test_run_sync_raises(self):
        """Sync run() must raise NotImplementedError."""
        node = self._make_node()
        with pytest.raises(NotImplementedError):
            node.run(clinical_notes=[])

    def test_feature_flag_disabled_passthrough(self):
        """When the flag is off, the input list is returned unchanged."""
        notes = [{"image_id": "IMG1", "status": "success", "_file_content": "xyz"}]
        node = self._make_node()
        with patch(
            f"{TEXT_EXTRACTOR_PATH}.feature_flag_service", _disabled_flag()
        ) as mock_flag:
            result = asyncio.run(node.run_async(clinical_notes=notes))
        mock_flag.is_enabled.assert_called_once_with(
            PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY, default=False
        )
        assert result["clinical_notes"] == notes
        assert "_file_content" not in result["clinical_notes"][0]
        assert "file_content" not in result["clinical_notes"][0]

    def test_empty_list_passthrough(self):
        """Empty input → empty output, no MCP call."""
        node = self._make_node()
        with patch(f"{TEXT_EXTRACTOR_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(node.run_async(clinical_notes=[]))
        assert result["clinical_notes"] == []

    def test_mcp_not_configured_passthrough(self):
        """When MCP_SERVER_URL is unset, the input list is returned unchanged."""
        with patch(f"{TEXT_EXTRACTOR_PATH}.settings") as mock_settings:
            mock_settings.MCP_SERVER_URL = None
            node = ClinicalNoteTextExtractorNode()

        notes = [{"image_id": "IMG1", "status": "success", "_file_content": "xyz"}]
        with patch(f"{TEXT_EXTRACTOR_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(node.run_async(clinical_notes=notes))
        assert result["clinical_notes"] == notes
        assert "_file_content" not in result["clinical_notes"][0]
        assert "file_content" not in result["clinical_notes"][0]

    def test_successful_text_extraction(self):
        """Happy-path: extracted_text is added to the record."""
        mcp_tool = MagicMock()
        # ← FIX #4: Return dict directly (outputs_to_state behavior)
        mcp_tool.ainvoke = AsyncMock(
            return_value={"combined_text": "Patient notes here"}
        )

        node = self._make_node(mcp_tool=mcp_tool)

        notes = [
            {
                "image_id": "IMG1",
                "image_filepath": "report.pdf",
                "_file_content": "base64data",
                "status": "success",
            }
        ]
        with patch(f"{TEXT_EXTRACTOR_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(node.run_async(clinical_notes=notes))

        enriched = result["clinical_notes"]
        assert len(enriched) == 1
        assert enriched[0]["extracted_text"] == "Patient notes here"
        assert enriched[0]["text_extraction_status"] == "success"
        assert "_file_content" not in enriched[0]
        assert "file_content" not in enriched[0]
        mcp_tool.ainvoke.assert_awaited_once_with(pdf_base64="base64data")

    def test_multiple_pdfs_all_extracted(self):
        """All success records receive text extraction calls."""
        mcp_tool = MagicMock()
        # ← FIX #5: Return dict directly
        mcp_tool.ainvoke = AsyncMock(return_value={"combined_text": "text"})

        node = self._make_node(mcp_tool=mcp_tool)
        notes = [
            {
                "image_id": f"IMG{i}",
                "image_filepath": f"doc{i}.pdf",
                "_file_content": "b64",
                "status": "success",
            }
            for i in range(4)
        ]
        with patch(f"{TEXT_EXTRACTOR_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(node.run_async(clinical_notes=notes))

        assert len(result["clinical_notes"]) == 4
        assert mcp_tool.ainvoke.await_count == 4

    def test_failed_records_skipped(self):
        """Records with status != 'success' are passed through without calling MCP."""
        mcp_tool = MagicMock()
        # ← FIX #6: Return dict directly
        mcp_tool.ainvoke = AsyncMock(return_value={"combined_text": "text"})

        node = self._make_node(mcp_tool=mcp_tool)
        notes = [
            {"image_id": "IMG1", "_file_content": "b64", "status": "success"},
            {"image_id": "IMG2", "status": "failed", "error": "download failed"},
        ]
        with patch(f"{TEXT_EXTRACTOR_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(node.run_async(clinical_notes=notes))

        enriched = result["clinical_notes"]
        assert len(enriched) == 2
        assert enriched[0]["text_extraction_status"] == "success"
        assert "text_extraction_status" not in enriched[1]
        assert mcp_tool.ainvoke.await_count == 1

    def test_mcp_exception_produces_failed_status(self):
        """MCP failure marks the record as failed without crashing."""
        mcp_tool = MagicMock()
        mcp_tool.ainvoke = AsyncMock(side_effect=RuntimeError("PDF error"))

        node = self._make_node(mcp_tool=mcp_tool)
        notes = [{"image_id": "IMG1", "_file_content": "b64", "status": "success"}]

        with patch(f"{TEXT_EXTRACTOR_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(node.run_async(clinical_notes=notes))

        enriched = result["clinical_notes"]
        assert enriched[0]["text_extraction_status"] == "failed"
        assert "PDF error" in enriched[0]["text_extraction_error"]

    def test_pages_text_objects_normalized_to_strings(self):
        """MCP page objects are flattened to plain strings for ES keyword mapping.

        The MCP tool returns pages_text as a list of dicts
        {word_count, page_number, text}. Storing dicts directly causes an ES
        document_parsing_exception because the field is mapped as keyword.
        """
        mcp_tool = MagicMock()
        mcp_tool.ainvoke = AsyncMock(
            return_value={
                "combined_text": "full text",
                "pages_text": [
                    {"word_count": 100, "page_number": 1, "text": "Page one text"},
                    {"word_count": 50, "page_number": 2, "text": "Page two text"},
                ],
            }
        )

        node = self._make_node(mcp_tool=mcp_tool)
        notes = [
            {
                "image_id": "IMG1",
                "image_filepath": "report.pdf",
                "_file_content": "base64data",
                "status": "success",
            }
        ]
        with patch(f"{TEXT_EXTRACTOR_PATH}.feature_flag_service", _enabled_flag()):
            result = asyncio.run(node.run_async(clinical_notes=notes))

        enriched = result["clinical_notes"]
        assert enriched[0]["text_extraction_status"] == "success"
        # pages_text must be a list of plain strings, not dicts
        assert enriched[0]["pages_text"] == ["Page one text", "Page two text"]
