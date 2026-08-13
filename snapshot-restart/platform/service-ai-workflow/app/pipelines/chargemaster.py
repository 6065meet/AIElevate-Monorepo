"""Chargemaster CSV parsing and processing pipeline.

This pipeline orchestrates the extraction, validation, and persistence of
chargemaster data from CSV files into structured contract standard charges.
"""

import csv
import json
from collections.abc import Iterable

from haystack import AsyncPipeline, Document
from haystack.components.builders import ChatPromptBuilder
from haystack.components.joiners import BranchJoiner
from haystack.components.preprocessors import DocumentCleaner
from haystack.components.validators import JsonSchemaValidator
from haystack.core.component import Component
from haystack.dataclasses import ChatMessage
from haystack.utils import Secret
from library_ai_logging.logging_config import setup_logging
from more_itertools import batched
from pydantic_generated_models.truepay_contract import Status, TruepayContract

from app.components.formatters.pydantic import (
    JsonToPydanticModel,
    PydanticModelToJson,
)
from app.components.gateways.chargemaster import StandardChargeWriter
from app.components.gateways.data_service import DataServicePydanticUpdater
from app.components.llm.retry_chat_generator import RetryableChatGenerator
from app.components.prompts.chargemaster import (
    ChargemasterElasticsearchErrorPrompt,
    ChargemasterPrompt,
    ChargemasterValidationErrorPrompt,
)
from app.core.config import settings
from app.models.chargemaster import StandardChargeList
from app.utils.file import SanitizedFilePath, verify_and_delete_file, verify_file_path
from app.utils.uuid import hash_uuid

global_logger = setup_logging()


class ChargemasterPipeline(AsyncPipeline):
    """Pipeline that converts CSV chargemaster data to validated standard charges.

    This pipeline orchestrates the complete chargemaster processing workflow:
    1. Document cleaning and preprocessing
    2. LLM-based extraction and structuring
    3. Schema validation with retry on errors
    4. Pydantic model conversion
    5. Persistence to Elasticsearch

    The pipeline uses a branching joiner pattern to handle three scenarios:
    - Initial extraction: standard_charge_prompt_builder
    - Validation errors: validation_error_prompt_builder (with retry)
    - Elasticsearch write errors: es_error_prompt_builder (with retry)

    Inputs:
        document_cleaner.documents: List[Document] - CSV rows as documents
        standard_charge_prompt_builder.header: str - CSV header for context

    Outputs:
        standard_charge_writer.success: List[BaseModel] - Successfully written charges
        standard_charge_writer.failed: List[BaseModel] - Failed charges (if any)
    """

    def __init__(self, debug: bool = False, logger=None, **kwargs):
        """Initialize the chargemaster pipeline.

        Args:
            debug: Enable detailed logging for debugging
                (tracing disabled due to Pydantic serialization issues)
            logger: Optional logger instance. If None, uses global logger from module
            **kwargs: Additional arguments passed to AsyncPipeline

        """
        super().__init__(**kwargs)

        # Use provided logger or fall back to global logger
        self.logger = logger if logger is not None else global_logger

        # Note: Haystack tracing disabled because it can't serialize Pydantic models
        # Use our custom logging instead (see StandardChargeWriter and pipeline logs)
        if debug:
            self.logger.info("Debug mode enabled - detailed logging active")

        if settings.GPT_MODEL_NAME is None or settings.CHAT_OPENAI_API_KEY is None:
            self.logger.error(
                f"Settings not configured properly for LLM usage: {settings}"
            )
            raise ValueError("Settings are not properly configured.")

        # Initialize all pipeline components
        self.components: dict[str, Component] = {
            "document_cleaner": DocumentCleaner(),
            "branch_joiner": BranchJoiner(list[ChatMessage]),
            "generator": RetryableChatGenerator(
                model=settings.GPT_MODEL_NAME,
                api_base_url=settings.LLM_SERVICE_URL,
                timeout=settings.LLM_TIMEOUT,
                # Disable streaming output to avoid JSON dump in logs
                streaming_callback=None,
                api_key=Secret.from_token(settings.CHAT_OPENAI_API_KEY),
                max_retries=settings.LLM_MAX_RETRIES,
                wait_start=settings.LLM_RETRY_WAIT_START,
                wait_multiplier=settings.LLM_RETRY_WAIT_MULTIPLIER,
                max_wait=settings.LLM_RETRY_MAX_WAIT,
                generation_kwargs={
                    "response_format": {
                        "type": "json_schema",
                        "json_schema": {
                            "name": "StandardCharge",
                            "schema": StandardChargeList.model_json_schema(),
                        },
                    }
                },
            ),
            "standard_charge_prompt_builder": ChatPromptBuilder(
                template=[
                    ChatMessage.from_system(ChargemasterPrompt.system),
                    ChatMessage.from_user(ChargemasterPrompt.user_template),
                ],
                required_variables=["documents"],
            ),
            "validation_error_prompt_builder": ChatPromptBuilder(
                template=[
                    ChatMessage.from_system(ChargemasterValidationErrorPrompt.system),
                    ChatMessage.from_user(
                        ChargemasterValidationErrorPrompt.user_template
                    ),
                    ChatMessage.from_assistant(
                        ChargemasterValidationErrorPrompt.assistant
                    ),
                ],
                required_variables=["validation_error"],
                variables=["validation_error"],
            ),
            "es_error_prompt_builder": ChatPromptBuilder(
                template=[
                    ChatMessage.from_system(
                        ChargemasterElasticsearchErrorPrompt.system
                    ),
                    ChatMessage.from_assistant(
                        ChargemasterElasticsearchErrorPrompt.assistant
                    ),
                ],
                required_variables=["documents"],
                variables=["documents"],
            ),
            "schema_validator": JsonSchemaValidator(
                json_schema=StandardChargeList.model_json_schema()
            ),
            "standard_charge_converter": JsonToPydanticModel(StandardChargeList),
            "standard_charge_writer": StandardChargeWriter(),
            "json_converter": PydanticModelToJson(),
        }

        self._build_charge_pipeline()

    def _add_components_to_pipeline(self):
        """Add all components to the pipeline."""
        for name, component in self.components.items():
            self.add_component(name, component)

    def _build_charge_pipeline(self) -> AsyncPipeline:
        """Build and wire the Haystack pipeline components.

        Pipeline Architecture:
        =====================

        STAGE 1: Document Preprocessing
        --------------------------------
        document_cleaner → standard_charge_prompt_builder
                           validation_error_prompt_builder
                           es_error_prompt_builder

        STAGE 2: Prompt Orchestration (Branch Joiner)
        ----------------------------------------------
        Three prompt builders feed into branch_joiner:
        - standard_charge_prompt_builder (initial extraction)
        - validation_error_prompt_builder (schema validation retry)
        - es_error_prompt_builder (write error retry)

        STAGE 3: LLM Generation & Validation Loop
        ------------------------------------------
        branch_joiner → generator → schema_validator
                                         ↓
                                    [validated] → standard_charge_converter
                                         ↓
                            [validation_error] → validation_error_prompt_builder
                                                           ↓
                                                (loops back to branch_joiner)

        STAGE 4: Persistence
        --------------------
        standard_charge_converter → standard_charge_writer
                                          ↓
                                     [success/failed outputs]

        STAGE 5: Error Handling (Future)
        ---------------------------------
        standard_charge_writer.failed → json_converter → es_error_prompt_builder
                                                               ↓
                                              (would loop back to branch_joiner)

        Returns:
            Self for method chaining

        """
        # Add all components
        self._add_components_to_pipeline()

        # ====================================================================
        # STAGE 1: Document Preprocessing
        # ====================================================================
        self.connect(
            "document_cleaner.documents", "standard_charge_prompt_builder.documents"
        )

        # ====================================================================
        # STAGE 2: Prompt Orchestration (Branch Joiner Setup)
        # ====================================================================
        # Wire all prompt builders to the branch joiner
        self.connect("standard_charge_prompt_builder.prompt", "branch_joiner.value")
        self.connect("validation_error_prompt_builder.prompt", "branch_joiner.value")
        self.connect("es_error_prompt_builder.prompt", "branch_joiner.value")

        # ====================================================================
        # STAGE 3: LLM Generation & Validation Loop
        # ====================================================================
        # Branch joiner feeds prompts to the generator
        self.connect("branch_joiner", "generator")

        # Generator output goes to schema validator
        self.connect("generator.replies", "schema_validator.messages")

        # Validated output converts to Pydantic models
        self.connect("schema_validator.validated", "standard_charge_converter.messages")

        # Validation errors loop back for retry
        self.connect(
            "schema_validator.validation_error",
            "validation_error_prompt_builder.validation_error",
        )

        # ====================================================================
        # STAGE 4: Persistence
        # ====================================================================
        # Converted entities are written to Elasticsearch
        self.connect(
            "standard_charge_converter.entities",
            "standard_charge_writer.entities",
        )

        # ====================================================================
        # STAGE 5: Error Handling (ES Write Failures)
        # ====================================================================
        # Failed writes are converted to documents and fed to the error prompt
        # which then loops back through the branch joiner for LLM retry
        self.connect("standard_charge_writer.failed", "json_converter.entities")
        self.connect("json_converter.documents", "es_error_prompt_builder.documents")

        return self


class ChargemasterPipelineFactory:
    """Factory to create and run ChargemasterPipeline instances.

    This factory handles the CSV file lifecycle:
    - File validation and opening
    - Batch processing for memory efficiency
    - Automatic cleanup after processing

    It converts CSV rows into Haystack Documents and processes them
    in configurable batches through the ChargemasterPipeline.
    """

    def __init__(
        self, debug: bool | None = None, delete_csv_file: bool = True, logger=None
    ):
        """Initialize the factory.

        Args:
            debug: Enable detailed tracing in pipeline execution.
                   If None, reads from DEBUG setting.
            delete_csv_file: Whether to delete the CSV file after processing
            logger: Optional logger instance. If None, uses global logger from module

        """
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
    ):
        """Run the pipeline with chargemaster CSV data.

        Processes a CSV file in batches, converting each row to a standard charge
        and persisting to Elasticsearch. The file is automatically deleted after
        processing (success or failure).

        Args:
            csv_file_path: Sanitized path to the CSV file containing chargemaster data
            contract_id: Contract identifier to associate with all charges
            payer_id: Payer identifier to associate with all charges
            payer_name: Payer name to associate with all charges
            batch_size: Number of CSV rows to process in each batch (default: 5)

        Returns:
            None - Results are logged and persisted to Elasticsearch

        Raises:
            FileNotFoundError: If the CSV file doesn't exist
            ValueError: If the file path is invalid or unsafe
            Exception: Any processing errors from the pipeline

        """
        # Store contract_id for contextual logging
        self.contract_id = contract_id

        verified_path = verify_file_path(csv_file_path)

        try:
            # Set contract status to processing at the start
            await self.update_contract_status(contract_id, Status.processing)

            # Track batch results
            batch_successes = 0
            batch_failures = 0

            # Open CSV file and create lazy reader
            with open(verified_path, encoding="utf-8") as csv_file:
                csv_reader = csv.reader(csv_file)

                # Store header separately
                header = next(csv_reader)

                # csv_reader is now a lazy iterator over the remaining rows
                rows = self.map_rows_to_document(
                    contract_id, payer_id, payer_name, header, csv_reader
                )

                # Process in batches for memory efficiency
                for batch_num, batch in enumerate(batched(rows, batch_size), start=1):
                    batch_list = list(batch)
                    self.logger.info(
                        f"[Contract {self.contract_id}] Processing batch {batch_num}: "
                        f"{len(batch_list)} rows sent to pipeline"
                    )
                    try:
                        result = await ChargemasterPipeline(
                            self.debug, logger=self.logger
                        ).run_async(
                            {
                                "document_cleaner": {"documents": batch_list},
                            }
                        )
                        # Log results from the pipeline
                        writer_output = result.get("standard_charge_writer", {})
                        success_count = len(writer_output.get("success", []))
                        failed_count = len(writer_output.get("failed", []))

                        # Mark batch as successful
                        batch_successes += 1

                        self.logger.info(
                            f"[Contract {self.contract_id}] Batch {batch_num} "
                            f"completed: {success_count} charges written, "
                            f"{failed_count} failed"
                        )
                    except Exception as batch_error:
                        batch_failures += 1
                        self.logger.error(
                            f"[Contract {self.contract_id}] Batch {batch_num} failed "
                            f"after retries: {batch_error}. "
                            f"Skipping batch and continuing..."
                        )
                        # Continue processing next batch instead of failing
                        # entire pipeline
                        continue

            # Set final status based on batch results
            total_batches = batch_successes + batch_failures
            if batch_successes == 0 and batch_failures > 0:
                # All batches failed - set to error
                await self.update_contract_status(contract_id, Status.processing_error)
                self.logger.error(
                    f"[Contract {self.contract_id}] Processing failed - "
                    f"all {total_batches} batches failed"
                )
            else:
                # At least one batch succeeded - set to draft
                await self.update_contract_status(contract_id, Status.draft)
                self.logger.info(
                    f"[Contract {self.contract_id}] Processing completed: "
                    f"{batch_successes} batches succeeded, "
                    f"{batch_failures} batches failed"
                )
        except Exception as e:
            # Catch catastrophic errors (file not found, CSV parse errors, etc.)
            self.logger.error(
                f"[Contract {contract_id}] Catastrophic error during processing: {e}"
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
            pass
            # By default, delete the CSV file after processing (success or failure)
            if self.delete_csv_file:
                self.logger.info(
                    f"[Contract {contract_id}] Deleting CSV file: {verified_path}"
                )
                verify_and_delete_file(verified_path)

    async def update_contract_status(self, contract_id: str, status: Status):
        """Update the status of a contract."""
        self.logger.info(f"[Contract {contract_id}] Updating status to {status}")

        contract_status_patch = TruepayContract.model_construct(status=status)

        await DataServicePydanticUpdater(settings.CONTRACTS_INDEX).run_async(
            contract_id, contract_status_patch
        )

    @staticmethod
    def row_to_document(
        contract_id: str,
        payer_id: str,
        payer_name: str,
        header: list[str],
        row: list[str],
    ) -> Document:
        """Convert a CSV row to a Haystack Document.

        Creates a Document with:
        - ID: Hash of row content + contract_id + payer_id (for idempotency)
        - Content: JSON string of row data with added contract_id and payer_id

        Args:
            contract_id: Contract identifier to add to the row
            payer_id: Payer identifier to add to the row
            payer_name: Payer name to add to the row
            header: CSV header columns
            row: CSV row values

        Returns:
            Document with the row data as JSON content

        """
        row_dict = dict(zip(header, row, strict=False))
        row_id = hash_uuid(",".join(row) + contract_id + payer_id)
        row_dict["id"] = row_id
        row_dict["payer_id"] = payer_id
        row_dict["payer_name"] = payer_name
        row_dict["contract_id"] = contract_id
        row_content = json.dumps(row_dict)

        return Document(id=row_id, content=row_content)

    @staticmethod
    def map_rows_to_document(
        contract_id: str,
        payer_id: str,
        payer_name: str,
        header: list[str],
        csv_iter: Iterable,
    ) -> Iterable[Document]:
        """Map CSV rows to Haystack Documents lazily.

        Uses a generator to avoid loading entire CSV into memory.

        Args:
            contract_id: Contract identifier to add to each row
            payer_id: Payer identifier to add to each row
            payer_name: Payer name to add to each row
            header: CSV header columns
            csv_iter: Iterator over CSV rows

        Returns:
            Iterable of Documents (generator)

        """
        return map(
            lambda row: ChargemasterPipelineFactory.row_to_document(
                contract_id, payer_id, payer_name, header, row
            ),
            csv_iter,
        )
