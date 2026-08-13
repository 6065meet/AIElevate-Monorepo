"""Tests for master schema pipeline wrapper."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest


class TestMasterSchemaPipeline:
    """Tests for the MasterSchemaPipeline wrapper class."""

    def test_initialization_default(self):
        """Test pipeline initialization without tracing."""
        from app.pipelines.master_schema import MasterSchemaPipeline

        pipeline = MasterSchemaPipeline()

        assert pipeline.processor is not None
        assert hasattr(pipeline, "run")

    def test_initialization_with_tracing(self):
        """Test pipeline initialization with tracing enabled."""
        from app.pipelines.master_schema import MasterSchemaPipeline

        with (
            patch("app.pipelines.master_schema.tracing") as mock_tracing,
            patch("app.pipelines.master_schema.LoggingTracer") as MockLoggingTracer,
        ):
            mock_tracer_instance = MagicMock()
            MockLoggingTracer.return_value = mock_tracer_instance

            pipeline = MasterSchemaPipeline(enable_tracing=True)

            # Verify tracing was enabled
            mock_tracing.enable_tracing.assert_called_once_with(mock_tracer_instance)
            assert pipeline.processor is not None

    @pytest.mark.asyncio
    async def test_run_success(self):
        """Test successful pipeline execution."""
        from app.pipelines.master_schema import MasterSchemaPipeline

        # Mock the processor
        mock_result = {
            "elasticsearch_pusher": {
                "save_result": {
                    "doc_id": "test-123",
                    "index": "master_schema",
                }
            }
        }

        with patch(
            "app.pipelines.master_schema.MasterSchemaProcessor"
        ) as MockProcessor:
            mock_processor_instance = AsyncMock()
            mock_processor_instance.run_async = AsyncMock(return_value=mock_result)
            MockProcessor.return_value = mock_processor_instance

            pipeline = MasterSchemaPipeline()
            result = await pipeline.run(
                claim_id="CLM-123",
                trans_id="TXN-456",
                connection_id="CONN-789",
                org_id="ORG-ABC",
            )

            assert result == mock_result
            mock_processor_instance.run_async.assert_called_once_with(
                claim_id="CLM-123",
                trans_id="TXN-456",
                connection_id="CONN-789",
                org_id="ORG-ABC",
            )

    @pytest.mark.asyncio
    async def test_run_pipeline_failure(self):
        """Test pipeline execution handles failures."""
        from app.pipelines.master_schema import MasterSchemaPipeline

        with patch(
            "app.pipelines.master_schema.MasterSchemaProcessor"
        ) as MockProcessor:
            mock_processor_instance = AsyncMock()
            mock_processor_instance.run_async = AsyncMock(
                side_effect=RuntimeError("Component failed")
            )
            MockProcessor.return_value = mock_processor_instance

            pipeline = MasterSchemaPipeline()

            with pytest.raises(RuntimeError, match="Master schema pipeline failed"):
                await pipeline.run(
                    claim_id="CLM-ERROR",
                    trans_id="TXN-ERROR",
                    connection_id="CONN-ERROR",
                    org_id="ORG-ERROR",
                )

    @pytest.mark.asyncio
    async def test_run_logs_start_and_completion(self):
        """Test pipeline logs start and completion messages."""
        from app.pipelines.master_schema import MasterSchemaPipeline

        mock_result = {"elasticsearch_pusher": {"save_result": {}}}

        with (
            patch("app.pipelines.master_schema.MasterSchemaProcessor") as MockProcessor,
            patch("app.pipelines.master_schema.logger") as mock_logger,
        ):
            mock_processor_instance = AsyncMock()
            mock_processor_instance.run_async = AsyncMock(return_value=mock_result)
            MockProcessor.return_value = mock_processor_instance

            pipeline = MasterSchemaPipeline()
            await pipeline.run(
                claim_id="CLM-LOG",
                trans_id="TXN-LOG",
                connection_id="CONN-LOG",
                org_id="ORG-LOG",
            )

            # Verify logging calls
            assert mock_logger.info.call_count == 2
            assert "Starting master schema pipeline" in str(
                mock_logger.info.call_args_list[0]
            )
            assert "completed successfully" in str(mock_logger.info.call_args_list[1])

    @pytest.mark.asyncio
    async def test_run_logs_errors(self):
        """Test pipeline logs errors on failure."""
        from app.pipelines.master_schema import MasterSchemaPipeline

        with (
            patch("app.pipelines.master_schema.MasterSchemaProcessor") as MockProcessor,
            patch("app.pipelines.master_schema.logger") as mock_logger,
        ):
            mock_processor_instance = AsyncMock()
            error_msg = "Database connection failed"
            mock_processor_instance.run_async = AsyncMock(
                side_effect=RuntimeError(error_msg)
            )
            MockProcessor.return_value = mock_processor_instance

            pipeline = MasterSchemaPipeline()

            with pytest.raises(RuntimeError):
                await pipeline.run(
                    claim_id="CLM-ERR",
                    trans_id="TXN-ERR",
                    connection_id="CONN-ERR",
                    org_id="ORG-ERR",
                )

            # Verify error was logged
            mock_logger.error.assert_called_once()
            assert "failed" in str(mock_logger.error.call_args)
            assert error_msg in str(mock_logger.error.call_args)

    def test_module_import_with_hyphen(self):
        """Test that the module correctly imports despite hyphenated directory."""
        # This tests that importlib.import_module works for "master-schema"
        from app.pipelines.master_schema import MasterSchemaProcessor

        assert MasterSchemaProcessor is not None
        assert hasattr(MasterSchemaProcessor, "run_async")
