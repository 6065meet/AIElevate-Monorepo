"""Chargemaster Haystack pipeline assembly.

This module owns the Haystack graph that cleans CSV documents, prompts the LLM,
validates structured output, and writes standard charges. CSV file lifecycle,
batch iteration, and row-to-document mapping live in adjacent modules so this
file stays focused on pipeline composition.
"""

from haystack import AsyncPipeline
from haystack.components.builders import ChatPromptBuilder
from haystack.components.joiners import BranchJoiner
from haystack.components.preprocessors import DocumentCleaner
from haystack.components.validators import JsonSchemaValidator
from haystack.core.component import Component
from haystack.dataclasses import ChatMessage
from haystack.utils import Secret
from library_ai_logging.logging_config import setup_logging

from app.components.formatters.pydantic import (
    JsonToPydanticModel,
    PydanticModelToJson,
)
from app.components.gateways.chargemaster import StandardChargeWriter
from app.components.llm.retry_chat_generator import RetryableChatGenerator
from app.core.config import settings
from app.models.chargemaster import StandardChargeList
from app.pipelines.chargemaster.prompts import (
    ChargemasterElasticsearchErrorPrompt,
    ChargemasterPrompt,
    ChargemasterValidationErrorPrompt,
)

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
