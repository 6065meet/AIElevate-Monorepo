"""Chargemaster pipeline for processing and analyzing chargemaster data."""

import csv
import json
import logging
from uuid import NAMESPACE_OID, uuid5

from haystack import AsyncPipeline, Document, tracing
from haystack.components.builders import ChatPromptBuilder
from haystack.components.generators.chat import OpenAIChatGenerator
from haystack.components.generators.utils import print_streaming_chunk
from haystack.components.preprocessors import DocumentCleaner
from haystack.components.validators import JsonSchemaValidator
from haystack.dataclasses import ChatMessage, StreamingChunk
from haystack.tracing.logging_tracer import LoggingTracer
from haystack.utils import Secret
from more_itertools import batched

from app.components.formatters.chargemaster import (
    StandardChargeConverterNode,
)
from app.components.gateways.chargemaster import StandardChargeWriterNode
from app.core.config import settings
from app.models.chargemaster import StandardChargeList
from app.utils.file import SanitizedFilePath, verify_and_delete_file, verify_file_path


class ChargemasterPipeline:
    """Pipeline for chargemaster data analysis and processing."""

    def __init__(self):
        """Initialize the chargemaster pipeline."""
        self.pipeline = AsyncPipeline()
        self._setup_tracing()
        self._build_pipeline()

    def _setup_tracing(self):
        """Enable Haystack tracing for pipeline debugging."""
        logging.getLogger("haystack").setLevel(logging.DEBUG)
        tracing.tracer.is_content_tracing_enabled = True  # type: ignore
        tracing.enable_tracing(
            LoggingTracer(
                tags_color_strings={  # type: ignore
                    "haystack.component.input": "\x1b[1;31m",  # Red for inputs
                    "haystack.component.name": "\x1b[1;34m",  # Blue for component names
                }
            )
        )

    def _build_pipeline(self):
        """Build the Haystack pipeline with components."""
        document_cleaner = DocumentCleaner()
        schema_validator = JsonSchemaValidator(
            json_schema=StandardChargeList.model_json_schema()
        )
        standard_charge_converter = StandardChargeConverterNode()
        standard_charge_writer = StandardChargeWriterNode(
            index="main_contract_standard_charges",
        )

        chat_prompt_builder = ChatPromptBuilder(
            template=[
                ChatMessage.from_system(
                    """
                    Analyze the chargemaster data provided as input from the
                    user, and CMS standard charges as a result. The input data
                    may contain errors or inconsistencies, and likely is not
                    complete.

                    Adhere strictly to your output schema and execute your
                    specialized task as well as possible. Please use UUIDs for
                    any internal identifiers required in the output schema.
                """
                ),
                ChatMessage.from_user("{{ header }}"),
                ChatMessage.from_user(
                    """
                    {% for doc in documents %}
                    {{ doc.content }}
                    {% endfor %}
                    """
                ),
            ]
        )

        async def async_print_streaming_chunk(chunk: StreamingChunk):
            print_streaming_chunk(chunk)

        generator = OpenAIChatGenerator(
            model=settings.GPT_MODEL_NAME,
            api_base_url=settings.VLLM_API_URL,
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
        )

        # Add components to pipeline
        self.pipeline.add_component("document_cleaner", document_cleaner)
        self.pipeline.add_component("prompt_builder", chat_prompt_builder)
        self.pipeline.add_component("llm", generator)
        self.pipeline.add_component("schema_validator", schema_validator)
        self.pipeline.add_component(
            "standard_charge_converter", standard_charge_converter
        )
        self.pipeline.add_component("standard_charge_writer", standard_charge_writer)

        # Connect components - CSV flows through processing then to prompt
        self.pipeline.connect("document_cleaner.documents", "prompt_builder.documents")
        self.pipeline.connect("prompt_builder", "llm")
        self.pipeline.connect("llm.replies", "schema_validator.messages")
        self.pipeline.connect(
            "schema_validator.validated", "standard_charge_converter.messages"
        )
        self.pipeline.connect(
            "standard_charge_converter.standard_charges",
            "standard_charge_writer.standard_charges",
        )

    async def run(self, csv_file_path: SanitizedFilePath, batch_size: int = 5):
        """Run the pipeline with chargemaster CSV data.

        Args:
          csv_file_path: path to the CSV file containing chargemaster data
          batch_size: number of rows to process in each batch

        Returns:
            Results of the pipeline execution as JSON.

        """
        verified_path = verify_file_path(csv_file_path)

        try:
            # Open CSV file and create lazy reader
            with open(verified_path, encoding="utf-8") as csv_file:
                csv_reader = csv.reader(csv_file)

                # Store header separately
                header = next(csv_reader)

                def row_to_document(row: list[str]) -> Document:
                    row_dict = dict(zip(header, row, strict=False))
                    row_id = str(uuid5(NAMESPACE_OID, ",".join(row)))
                    row_dict["id"] = row_id
                    row_content = json.dumps(row_dict)

                    return Document(id=row_id, content=row_content)

                # csv_reader is now a lazy iterator over the remaining rows
                rows = map(row_to_document, csv_reader)

                for batch in batched(rows, batch_size):
                    await self.pipeline.run_async(
                        {
                            "document_cleaner": {"documents": list(batch)},
                            "prompt_builder": {"header": ",".join(header)},
                        }
                    )
        finally:
            # Delete the CSV file after processing
            verify_and_delete_file(verified_path)

    def get_pipeline(self) -> AsyncPipeline:
        """Return the underlying Haystack pipeline."""
        return self.pipeline
