"""Tests for writeoff ratio pipeline."""

from unittest.mock import AsyncMock, MagicMock, patch

from app.pipelines.writeoff_ratio import (
    DEFAULT_WRITEOFF_INDEX,
    build_writeoff_ratio_pipeline,
    get_writeoff_ratio_pipeline,
    run_writeoff_ratio_pipeline,
)


class TestBuildWriteoffRatioPipeline:
    """Test the build_writeoff_ratio_pipeline function."""

    @patch("app.pipelines.writeoff_ratio.Pipeline")
    @patch("app.pipelines.writeoff_ratio.WriteoffRetrieverNode")
    @patch("app.pipelines.writeoff_ratio.WriteoffComputeNode")
    @patch("app.pipelines.writeoff_ratio.WriteoffWriterNode")
    def test_build_pipeline_creates_pipeline(
        self,
        mock_writer,
        mock_compute,
        mock_retriever,
        mock_pipeline_class,
    ):
        """Test that build_writeoff_ratio_pipeline creates a Pipeline object."""
        mock_pipeline_instance = MagicMock()
        mock_pipeline_class.return_value = mock_pipeline_instance

        pipeline = build_writeoff_ratio_pipeline(
            data_client=MagicMock(),
            index_name="test_index",
        )
        assert pipeline is not None
        mock_pipeline_class.assert_called_once()

    @patch("app.pipelines.writeoff_ratio.Pipeline")
    @patch("app.pipelines.writeoff_ratio.WriteoffRetrieverNode")
    @patch("app.pipelines.writeoff_ratio.WriteoffComputeNode")
    @patch("app.pipelines.writeoff_ratio.WriteoffWriterNode")
    def test_build_pipeline_with_custom_size(
        self,
        mock_writer,
        mock_compute,
        mock_retriever,
        mock_pipeline_class,
    ):
        """Test building pipeline with custom retrieval size."""
        mock_pipeline_instance = MagicMock()
        mock_pipeline_class.return_value = mock_pipeline_instance

        pipeline = build_writeoff_ratio_pipeline(
            data_client=MagicMock(),
            index_name="test_index",
            size=200,
        )
        assert pipeline is not None
        # Verify WriteoffRetrieverNode was called with correct size
        mock_retriever.assert_called_once()
        call_kwargs = mock_retriever.call_args[1]
        assert call_kwargs["size"] == 200

    @patch("app.pipelines.writeoff_ratio.Pipeline")
    @patch("app.pipelines.writeoff_ratio.WriteoffRetrieverNode")
    @patch("app.pipelines.writeoff_ratio.WriteoffComputeNode")
    @patch("app.pipelines.writeoff_ratio.WriteoffWriterNode")
    def test_build_pipeline_with_custom_writeoff_field(
        self,
        mock_writer,
        mock_compute,
        mock_retriever,
        mock_pipeline_class,
    ):
        """Test building pipeline with custom writeoff field name."""
        mock_pipeline_instance = MagicMock()
        mock_pipeline_class.return_value = mock_pipeline_instance

        pipeline = build_writeoff_ratio_pipeline(
            data_client=MagicMock(),
            index_name="test_index",
            writeoff_field="custom_field",
        )
        assert pipeline is not None
        mock_retriever.assert_called_once()
        call_kwargs = mock_retriever.call_args[1]
        assert call_kwargs["writeoff_field"] == "custom_field"


class TestGetWriteoffRatioPipeline:
    """Test the get_writeoff_ratio_pipeline function."""

    @patch("app.pipelines.writeoff_ratio.build_writeoff_ratio_pipeline")
    def test_get_pipeline_default_index(self, mock_build):
        """Test getting pipeline with default index."""
        mock_pipeline = MagicMock()
        mock_build.return_value = mock_pipeline

        pipeline = get_writeoff_ratio_pipeline()
        assert pipeline is not None
        mock_build.assert_called_once()
        call_kwargs = mock_build.call_args[1]
        assert call_kwargs["index_name"] == DEFAULT_WRITEOFF_INDEX

    @patch("app.pipelines.writeoff_ratio.build_writeoff_ratio_pipeline")
    def test_get_pipeline_custom_index(self, mock_build):
        """Test getting pipeline with custom index."""
        mock_pipeline = MagicMock()
        mock_build.return_value = mock_pipeline

        pipeline = get_writeoff_ratio_pipeline(index_name="custom_index")
        assert pipeline is not None
        mock_build.assert_called_once()
        call_kwargs = mock_build.call_args[1]
        assert call_kwargs["index_name"] == "custom_index"

    @patch("app.pipelines.writeoff_ratio.build_writeoff_ratio_pipeline")
    def test_get_pipeline_custom_size(self, mock_build):
        """Test getting pipeline with custom size."""
        mock_pipeline = MagicMock()
        mock_build.return_value = mock_pipeline

        pipeline = get_writeoff_ratio_pipeline(size=500)
        assert pipeline is not None
        mock_build.assert_called_once()
        call_kwargs = mock_build.call_args[1]
        assert call_kwargs["size"] == 500


class TestRunWriteoffRatioPipeline:
    """Test the run_writeoff_ratio_pipeline function."""

    @patch("app.pipelines.writeoff_ratio.build_writeoff_ratio_pipeline")
    def test_run_pipeline_empty_results(self, mock_build):
        """Test running pipeline with no matching claims."""
        mock_pipeline = MagicMock()
        mock_pipeline.run_async = AsyncMock(
            return_value={
                "writeoff_writer": {
                    "write_results": {"documents_written": 0, "doc_ids": []}
                }
            }
        )
        mock_build.return_value = mock_pipeline

        result = run_writeoff_ratio_pipeline(
            index_name="test_index",
        )
        assert isinstance(result, dict)
        assert result["documents_written"] == 0

    @patch("app.pipelines.writeoff_ratio.build_writeoff_ratio_pipeline")
    def test_run_pipeline_returns_dict(self, mock_build):
        """Test that run_writeoff_ratio_pipeline returns a dict."""
        mock_pipeline = MagicMock()
        mock_pipeline.run_async = AsyncMock(
            return_value={
                "writeoff_writer": {
                    "write_results": {"documents_written": 1, "doc_ids": ["claim_1"]}
                }
            }
        )
        mock_build.return_value = mock_pipeline

        result = run_writeoff_ratio_pipeline(
            index_name="test_index",
        )
        assert isinstance(result, dict)
        assert result["documents_written"] == 1
        assert "claim_1" in result["doc_ids"]

    @patch("app.pipelines.writeoff_ratio.build_writeoff_ratio_pipeline")
    def test_run_pipeline_with_custom_size(self, mock_build):
        """Test running pipeline with custom size parameter."""
        mock_pipeline = MagicMock()
        mock_pipeline.run_async = AsyncMock(
            return_value={
                "writeoff_writer": {
                    "write_results": {"documents_written": 0, "doc_ids": []}
                }
            }
        )
        mock_build.return_value = mock_pipeline

        result = run_writeoff_ratio_pipeline(
            index_name="test_index",
            size=500,
        )
        assert isinstance(result, dict)
        mock_build.assert_called_once()
        call_kwargs = mock_build.call_args[1]
        assert call_kwargs["size"] == 500

    @patch("app.pipelines.writeoff_ratio.build_writeoff_ratio_pipeline")
    def test_run_pipeline_with_extra_filters(self, mock_build):
        """Test running pipeline with extra filters."""
        mock_pipeline = MagicMock()
        mock_pipeline.run_async = AsyncMock(
            return_value={
                "writeoff_writer": {
                    "write_results": {"documents_written": 0, "doc_ids": []}
                }
            }
        )
        mock_build.return_value = mock_pipeline

        filters = {"claim_status": "open"}
        result = run_writeoff_ratio_pipeline(
            index_name="test_index",
            extra_filters=filters,
        )
        assert isinstance(result, dict)
