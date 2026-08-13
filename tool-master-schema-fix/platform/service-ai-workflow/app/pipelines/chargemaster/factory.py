"""Chargemaster CSV file lifecycle and batching.

This module owns file validation, CSV iteration, batch execution, status
updates, and cleanup. The Haystack graph itself lives in `pipeline.py`, while
row-to-document helpers live in `mapping.py`.
"""

import csv
import sys

from more_itertools import batched
from pydantic_generated_models.truepay_contract import Status, TruepayContract

from app.components.gateways.data_service import DataServicePydanticUpdater
from app.core.config import settings
from app.utils.file import SanitizedFilePath, verify_and_delete_file, verify_file_path

from .mapping import map_rows_to_documents, row_to_document
from .pipeline import global_logger

__all__ = [
    "ChargemasterPipelineFactory",
    "DataServicePydanticUpdater",
    "SanitizedFilePath",
    "verify_and_delete_file",
    "verify_file_path",
]


def _package_api():
    """Return the chargemaster package module for patchable runtime helpers."""
    return sys.modules[__package__]


class ChargemasterPipelineFactory:
    """Create and run chargemaster pipelines over CSV batches."""

    def __init__(
        self, debug: bool | None = None, delete_csv_file: bool = True, logger=None
    ):
        """Initialize batch execution settings and runtime logger."""
        self.debug = debug if debug is not None else settings.DEBUG
        self.delete_csv_file = delete_csv_file
        self.logger = logger if logger is not None else global_logger

    async def run(
        self,
        csv_file_path: SanitizedFilePath,
        contract_id: str,
        payer_id: str,
        payer_name: str,
        batch_size: int = settings.STANDARD_CHARGE_BATCH_SIZE,
    ) -> None:
        """Process a chargemaster CSV file through the pipeline in batches."""
        self.contract_id = contract_id
        verified_path = _package_api().verify_file_path(csv_file_path)

        try:
            await self.update_contract_status(contract_id, Status.processing)
            batch_successes, batch_failures = await self._process_batches(
                verified_path=verified_path,
                contract_id=contract_id,
                payer_id=payer_id,
                payer_name=payer_name,
                batch_size=batch_size,
            )
            await self._finalize_status(
                contract_id=contract_id,
                batch_successes=batch_successes,
                batch_failures=batch_failures,
            )
        except Exception as exc:
            self.logger.error(
                f"[Contract {contract_id}] Catastrophic error during processing: {exc}"
            )
            try:
                await self.update_contract_status(contract_id, Status.processing_error)
            except Exception as update_error:
                self.logger.error(
                    f"[Contract {contract_id}] Failed to update contract "
                    f"status: {update_error}"
                )
            raise
        finally:
            if self.delete_csv_file:
                self.logger.info(
                    f"[Contract {contract_id}] Deleting CSV file: {verified_path}"
                )
                _package_api().verify_and_delete_file(verified_path)

    async def _process_batches(
        self,
        *,
        verified_path: str,
        contract_id: str,
        payer_id: str,
        payer_name: str,
        batch_size: int,
    ) -> tuple[int, int]:
        """Open the CSV file, batch rows, and run the chargemaster pipeline."""
        batch_successes = 0
        batch_failures = 0

        with open(verified_path, encoding="utf-8") as csv_file:
            csv_reader = csv.reader(csv_file)
            header = next(csv_reader)
            rows = map_rows_to_documents(
                contract_id, payer_id, payer_name, header, csv_reader
            )

            for batch_num, batch in enumerate(batched(rows, batch_size), start=1):
                batch_list = list(batch)
                self.logger.info(
                    f"[Contract {self.contract_id}] Processing batch {batch_num}: "
                    f"{len(batch_list)} rows sent to pipeline"
                )
                try:
                    result = (
                        await _package_api()
                        .ChargemasterPipeline(self.debug, logger=self.logger)
                        .run_async(
                            {
                                "document_cleaner": {"documents": batch_list},
                            }
                        )
                    )
                    writer_output = result.get("standard_charge_writer", {})
                    success_count = len(writer_output.get("success", []))
                    failed_count = len(writer_output.get("failed", []))
                    batch_successes += 1

                    self.logger.info(
                        f"[Contract {self.contract_id}] Batch {batch_num} completed: "
                        f"{success_count} charges written, {failed_count} failed"
                    )
                except Exception as batch_error:
                    batch_failures += 1
                    self.logger.error(
                        f"[Contract {self.contract_id}] Batch {batch_num} failed "
                        f"after retries: {batch_error}. "
                        f"Skipping batch and continuing..."
                    )

        return batch_successes, batch_failures

    async def _finalize_status(
        self,
        *,
        contract_id: str,
        batch_successes: int,
        batch_failures: int,
    ) -> None:
        """Update the contract status after all CSV batches have run."""
        total_batches = batch_successes + batch_failures
        if batch_successes == 0 and batch_failures > 0:
            await self.update_contract_status(contract_id, Status.processing_error)
            self.logger.error(
                f"[Contract {self.contract_id}] Processing failed - "
                f"all {total_batches} batches failed"
            )
            return

        await self.update_contract_status(contract_id, Status.draft)
        self.logger.info(
            f"[Contract {self.contract_id}] Processing completed: "
            f"{batch_successes} batches succeeded, "
            f"{batch_failures} batches failed"
        )

    async def update_contract_status(self, contract_id: str, status: Status) -> None:
        """Update the status of a contract in the data service."""
        self.logger.info(f"[Contract {contract_id}] Updating status to {status}")
        contract_status_patch = TruepayContract.model_construct(status=status)
        updater = _package_api().DataServicePydanticUpdater(settings.CONTRACTS_INDEX)
        await updater.run_async(contract_id, contract_status_patch)

    @staticmethod
    def row_to_document(
        contract_id: str,
        payer_id: str,
        payer_name: str,
        header: list[str],
        row: list[str],
    ):
        """Expose the row-to-document helper on the historical factory surface."""
        return row_to_document(contract_id, payer_id, payer_name, header, row)

    @staticmethod
    def map_rows_to_document(
        contract_id: str,
        payer_id: str,
        payer_name: str,
        header: list[str],
        csv_iter,
    ):
        """Expose lazy row mapping on the historical factory surface."""
        return map_rows_to_documents(
            contract_id, payer_id, payer_name, header, csv_iter
        )
