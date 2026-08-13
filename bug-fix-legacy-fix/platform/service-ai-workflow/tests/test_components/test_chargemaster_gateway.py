"""Tests for the StandardChargeWriter component in the chargemaster pipeline."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.components.gateways.chargemaster import StandardChargeWriter
from app.models.chargemaster import StandardChargeList
from tests.helpers.chargemaster import (
    create_standard_charge,
    create_standard_charge_list,
)


class TestStandardChargeWriter:
    """Test the StandardChargeWriter component."""

    def test_initialization(self):
        """Test StandardChargeWriter initialization."""
        writer = StandardChargeWriter()
        assert isinstance(writer, StandardChargeWriter)

    def test_run_raises_not_implemented(self):
        """Test that synchronous run raises NotImplementedError."""
        writer = StandardChargeWriter()
        with pytest.raises(NotImplementedError, match="Use run_async"):
            writer.run(entities=[])

    @pytest.mark.asyncio
    async def test_run_async_empty_entities(self):
        """Test run_async with empty entities list."""
        writer = StandardChargeWriter()
        result = await writer.run_async(entities=[])

        assert result == {}

    @pytest.mark.asyncio
    async def test_run_async_with_standard_charge_list(self):
        """Test run_async with StandardChargeList containing charges."""
        writer = StandardChargeWriter()
        charge_list = create_standard_charge_list()

        with patch(
            "app.components.gateways.chargemaster.DataServicePydanticBulkUpdater"
        ) as mock_ds_writer_class:
            mock_ds_writer = MagicMock()
            mock_ds_writer.run_async = AsyncMock(
                return_value={
                    "success": [charge_list.charges[0]],
                    "failed": [],
                }
            )
            mock_ds_writer_class.return_value = mock_ds_writer

            result = await writer.run_async(entities=[charge_list])

            assert "success" in result
            assert len(result["success"]) == 1
            assert "failed" not in result
            mock_ds_writer.run_async.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_run_async_with_individual_charge(self):
        """Test run_async with individual ContractStandardCharge."""
        writer = StandardChargeWriter()
        charge = create_standard_charge()

        with patch(
            "app.components.gateways.chargemaster.DataServicePydanticBulkUpdater"
        ) as mock_ds_writer_class:
            mock_ds_writer = MagicMock()
            mock_ds_writer.run_async = AsyncMock(
                return_value={"success": [charge], "failed": []}
            )
            mock_ds_writer_class.return_value = mock_ds_writer

            result = await writer.run_async(entities=[charge])

            assert "success" in result
            assert len(result["success"]) == 1
            mock_ds_writer.run_async.assert_awaited_once_with([charge])

    @pytest.mark.asyncio
    async def test_run_async_handles_write_errors(self):
        """Test run_async handles errors during write operations."""
        writer = StandardChargeWriter()

        with patch(
            "app.components.gateways.chargemaster.DataServicePydanticBulkUpdater"
        ) as mock_ds_writer_class:
            mock_ds_writer = MagicMock()
            mock_ds_writer.run_async = AsyncMock(side_effect=Exception("Write error"))
            mock_ds_writer_class.return_value = mock_ds_writer

            result = await writer.run_async(entities=[create_standard_charge_list()])

            assert "failed" in result
            assert len(result["failed"]) == 5

    @pytest.mark.asyncio
    async def test_run_async_with_empty_charge_list(self):
        """Test run_async with StandardChargeList containing no charges."""
        writer = StandardChargeWriter()
        empty_list = StandardChargeList.model_construct(charges=[])

        with patch(
            "app.components.gateways.chargemaster.DataServicePydanticBulkUpdater"
        ) as mock_ds_writer_class:
            mock_ds_writer = MagicMock()
            mock_ds_writer.run_async = AsyncMock(
                return_value={"success": [], "failed": []}
            )
            mock_ds_writer_class.return_value = mock_ds_writer

            result = await writer.run_async(entities=[empty_list])

            assert result == {}
