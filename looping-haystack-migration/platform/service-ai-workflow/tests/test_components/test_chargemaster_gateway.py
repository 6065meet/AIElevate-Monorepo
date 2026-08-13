"""Tests for the StandardChargeWriter component in the chargemaster pipeline."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from pydantic_generated_models.contract_standard_charge import (
    CodeType,
    ContractStandardCharge,
    Methodology,
    PlanType,
    Setting,
)

from app.components.gateways.chargemaster import StandardChargeWriter
from app.models.chargemaster import StandardChargeList


@pytest.fixture
def mock_standard_charge():
    """Provide a mock ContractStandardCharge instance."""
    return ContractStandardCharge(
        id="test-charge-id",
        contract_id="test-contract-123",
        payer_id="test-payer-456",
        code="0523T",
        code_type=CodeType.cpt,
        description="QFR, Intraproc. FFR WInterp",
        setting=Setting.outpatient,
        plan_type=PlanType.ppo,
        methodology=Methodology.case_rate,
        standard_charge_dollar=534.0,
        drug_unit_of_measurement=None,
        minimum_charge=None,
        maximum_charge=None,
        gross_charge=None,
        discounted_cash=None,
        standard_charge_percentage=None,
        estimated_amount=None,
        additional_payer_notes=None,
    )


@pytest.fixture
def mock_standard_charge_list(mock_standard_charge):
    """Provide a mock StandardChargeList instance."""
    return StandardChargeList(charges=[mock_standard_charge])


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
    async def test_run_async_with_standard_charge_list(self, mock_standard_charge_list):
        """Test run_async with StandardChargeList containing charges."""
        writer = StandardChargeWriter()

        with patch(
            "app.components.gateways.chargemaster.DataServicePydanticBulkUpdater"
        ) as mock_ds_writer_class:
            mock_ds_writer = MagicMock()
            mock_ds_writer.run_async = AsyncMock(
                return_value={
                    "success": [mock_standard_charge_list.charges[0]],
                    "failed": [],
                }
            )
            mock_ds_writer_class.return_value = mock_ds_writer

            result = await writer.run_async(entities=[mock_standard_charge_list])

            assert "success" in result
            assert len(result["success"]) == 1
            assert "failed" not in result
            mock_ds_writer.run_async.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_run_async_with_individual_charge(self, mock_standard_charge):
        """Test run_async with individual ContractStandardCharge."""
        writer = StandardChargeWriter()

        with patch(
            "app.components.gateways.chargemaster.DataServicePydanticBulkUpdater"
        ) as mock_ds_writer_class:
            mock_ds_writer = MagicMock()
            mock_ds_writer.run_async = AsyncMock(
                return_value={"success": [mock_standard_charge], "failed": []}
            )
            mock_ds_writer_class.return_value = mock_ds_writer

            result = await writer.run_async(entities=[mock_standard_charge])

            assert "success" in result
            assert len(result["success"]) == 1
            mock_ds_writer.run_async.assert_awaited_once_with([mock_standard_charge])

    @pytest.mark.asyncio
    async def test_run_async_handles_write_errors(self, mock_standard_charge_list):
        """Test run_async handles errors during write operations."""
        writer = StandardChargeWriter()

        with patch(
            "app.components.gateways.chargemaster.DataServicePydanticBulkUpdater"
        ) as mock_ds_writer_class:
            mock_ds_writer = MagicMock()
            mock_ds_writer.run_async = AsyncMock(side_effect=Exception("Write error"))
            mock_ds_writer_class.return_value = mock_ds_writer

            result = await writer.run_async(entities=[mock_standard_charge_list])

            assert "failed" in result
            assert len(result["failed"]) == 1

    @pytest.mark.asyncio
    async def test_run_async_with_empty_charge_list(self):
        """Test run_async with StandardChargeList containing no charges."""
        writer = StandardChargeWriter()
        empty_list = StandardChargeList(charges=[])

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
