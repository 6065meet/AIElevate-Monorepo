"""Chargemaster CSV parsing and processing pipeline.

This pipeline orchestrates the extraction, validation, and persistence of
chargemaster data from CSV files into structured contract standard charges.
"""

import csv
import json
from collections.abc import Iterable

from haystack import AsyncPipeline, Document
from haystack.components.builders import ChatPromptBuilder
from haystack.components.generators.chat import OpenAIChatGenerator
from haystack.components.joiners import BranchJoiner
from haystack.components.preprocessors import DocumentCleaner
from haystack.components.validators import JsonSchemaValidator
from haystack.core.component import Component
from haystack.dataclasses import ChatMessage
from haystack.utils import Secret
from library_ai_logging.logging_config import setup_logging
from more_itertools import batched

from app.components.formatters.pydantic import (
    JsonToPydanticModel,
    PydanticModelToJson,
)
from app.components.gateways.chargemaster import StandardChargeWriter
from app.components.prompts.chargemaster import (
    ChargemasterElasticsearchErrorPrompt,
    ChargemasterPrompt,
    ChargemasterValidationErrorPrompt,
)
from app.core.config import settings
from app.models.chargemaster import StandardChargeList
from app.utils.file import SanitizedFilePath, verify_and_delete_file, verify_file_path
from app.utils.logging import async_print_streaming_chunk, setup_tracing
from app.utils.uuid import hash_uuid

logger = setup_logging("service-ai-workflow")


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

    def __init__(self, debug: bool = False, **kwargs):
        """Initialize the chargemaster pipeline.

        Args:
            debug: Enable detailed tracing for debugging
            **kwargs: Additional arguments passed to AsyncPipeline

        """
        super().__init__(**kwargs)
        if debug:
            setup_tracing()

        if settings.GPT_MODEL_NAME is None or settings.CHAT_OPENAI_API_KEY is None:
            logger.error(f"Settings not configured properly for LLM usage: {settings}")
            raise ValueError("Settings are not properly configured.")

        # Initialize all pipeline components
        self.components: dict[str, Component] = {
            "document_cleaner": DocumentCleaner(),
            "branch_joiner": BranchJoiner(list[ChatMessage]),
            "generator": OpenAIChatGenerator(
                model=settings.GPT_MODEL_NAME,
                api_base_url=settings.LLM_SERVICE_URL,
                timeout=None,
                streaming_callback=async_print_streaming_chunk,
                api_key=Secret.from_token(settings.CHAT_OPENAI_API_KEY),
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
        self.connect("standard_charge_prompt_builder", "branch_joiner")
        self.connect("validation_error_prompt_builder", "branch_joiner")
        self.connect("es_error_prompt_builder", "branch_joiner")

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

    def __init__(self, debug: bool = False):
        """Initialize the factory.

        Args:
            debug: Enable detailed tracing in pipeline execution

        """
        self.debug = debug

    async def run(
        self,
        csv_file_path: SanitizedFilePath,
        contract_id: str,
        payer_id: str,
        batch_size: int = 5,
    ):
        """Run the pipeline with chargemaster CSV data.

        Processes a CSV file in batches, converting each row to a standard charge
        and persisting to Elasticsearch. The file is automatically deleted after
        processing (success or failure).

        Args:
            csv_file_path: Sanitized path to the CSV file containing chargemaster data
            contract_id: Contract identifier to associate with all charges
            payer_id: Payer identifier to associate with all charges
            batch_size: Number of CSV rows to process in each batch (default: 5)

        Returns:
            None - Results are logged and persisted to Elasticsearch

        Raises:
            FileNotFoundError: If the CSV file doesn't exist
            ValueError: If the file path is invalid or unsafe
            Exception: Any processing errors from the pipeline

        """
        verified_path = verify_file_path(csv_file_path)

        try:
            # Open CSV file and create lazy reader
            with open(verified_path, encoding="utf-8") as csv_file:
                csv_reader = csv.reader(csv_file)

                # Store header separately
                header = next(csv_reader)

                # csv_reader is now a lazy iterator over the remaining rows
                rows = self.map_rows_to_document(
                    contract_id, payer_id, header, csv_reader
                )

                # Process in batches for memory efficiency
                for batch in batched(rows, batch_size):
                    await ChargemasterPipeline(self.debug).run_async(
                        {
                            "document_cleaner": {"documents": list(batch)},
                        }
                    )
        finally:
            # Delete the CSV file after processing (success or failure)
            logger.info(f"Deleting CSV file: {verified_path}")
            verify_and_delete_file(verified_path)

    @staticmethod
    def row_to_document(
        contract_id: str, payer_id: str, header: list[str], row: list[str]
    ) -> Document:
        """Convert a CSV row to a Haystack Document.

        Creates a Document with:
        - ID: Hash of row content + contract_id + payer_id (for idempotency)
        - Content: JSON string of row data with added contract_id and payer_id

        Args:
            contract_id: Contract identifier to add to the row
            payer_id: Payer identifier to add to the row
            header: CSV header columns
            row: CSV row values

        Returns:
            Document with the row data as JSON content

        """
        row_dict = dict(zip(header, row, strict=False))
        row_id = hash_uuid(",".join(row) + contract_id + payer_id)
        row_dict["id"] = row_id
        row_dict["payer_id"] = payer_id
        row_dict["contract_id"] = contract_id
        row_content = json.dumps(row_dict)

        return Document(id=row_id, content=row_content)

    @staticmethod
    def map_rows_to_document(
        contract_id: str,
        payer_id: str,
        header: list[str],
        csv_iter: Iterable,
    ) -> Iterable[Document]:
        """Map CSV rows to Haystack Documents lazily.

        Uses a generator to avoid loading entire CSV into memory.

        Args:
            contract_id: Contract identifier to add to each row
            payer_id: Payer identifier to add to each row
            header: CSV header columns
            csv_iter: Iterator over CSV rows

        Returns:
            Iterable of Documents (generator)

        """
        return map(
            lambda row: ChargemasterPipelineFactory.row_to_document(
                contract_id, payer_id, header, row
            ),
            csv_iter,
        )
