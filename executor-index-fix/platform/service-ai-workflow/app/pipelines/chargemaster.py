"""Chargemaster pipeline for processing and analyzing chargemaster data."""

import logging
from typing import Any

from haystack import Pipeline, tracing
from haystack.components.builders import ChatPromptBuilder
from haystack.components.converters.csv import CSVToDocument
from haystack.components.generators.chat import OpenAIChatGenerator
from haystack.components.generators.utils import print_streaming_chunk
from haystack.components.joiners import DocumentJoiner
from haystack.components.preprocessors import (
    DocumentCleaner,
    DocumentSplitter,
)
from haystack.dataclasses import ChatMessage
from haystack.tracing.logging_tracer import LoggingTracer
from library_ai_logging.logging_config import setup_logging
from pydantic import BaseModel

from app.core.config import settings


class StandardCharge(BaseModel):
    """Data model for a standard charge entry in the chargemaster."""

    code: str
    code_type: str
    amount: str


class ChargemasterPipeline:
    """Pipeline for chargemaster data analysis and processing."""

    def __init__(self, api_key: str | None = None):
        """Initialize the chargemaster pipeline.

        Args:
          api_key: OpenAI API key for the generator component

        """
        self.pipeline = Pipeline()
        self.api_key = api_key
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
        # Add your Haystack components here
        # document_store = InMemoryDocumentStore()
        csv_converter = CSVToDocument()
        document_cleaner = DocumentCleaner()
        document_splitter = DocumentSplitter(
            split_by="word", split_length=1000, split_overlap=100
        )
        document_joiner = DocumentJoiner()
        # document_writer = DocumentWriter(document_store=document_store)

        chat_prompt_builder = ChatPromptBuilder(
            template=[
                ChatMessage.from_system(
                    """
                    Analyze the chargemaster data provided as input from the
                    user, and generate a CMS compliant chargemaster CSV file as
                    a result. The input data may contain errors or
                    inconsistencies, and likely is not complete.
                    """
                ),
                ChatMessage.from_user("{{ documents[0].content }}"),
            ]
        )

        generator = OpenAIChatGenerator(
            model=settings.GPT_MODEL_NAME,
            api_base_url=settings.VLLM_API_URL,
            timeout=None,
            streaming_callback=print_streaming_chunk,
        )

        # generator = PlatformLLMChatGenerator(
        #     generation_kwargs={
        #         "response_format": StandardCharge,
        #     }
        # )

        # Add components to pipeline
        self.pipeline.add_component("csv_converter", csv_converter)
        self.pipeline.add_component("document_splitter", document_splitter)
        self.pipeline.add_component("document_cleaner", document_cleaner)
        self.pipeline.add_component("document_joiner", document_joiner)
        # self.pipeline.add_component("document_writer", document_writer)
        self.pipeline.add_component("prompt_builder", chat_prompt_builder)
        self.pipeline.add_component("llm", generator)

        # Connect components - CSV flows through processing then to prompt
        self.pipeline.connect("csv_converter.documents", "document_splitter.documents")
        self.pipeline.connect(
            "document_splitter.documents", "document_cleaner.documents"
        )
        self.pipeline.connect("document_cleaner.documents", "document_joiner.documents")
        self.pipeline.connect("document_joiner.documents", "prompt_builder.documents")
        self.pipeline.connect("prompt_builder.prompt", "llm.messages")

    def run(self, csv_file_path: str) -> dict[str, Any]:
        """Run the pipeline with chargemaster CSV data.

        Args:
          csv_file_path: Path to the CSV file containing chargemaster data

        Returns:
          Pipeline execution results

        """
        logger = setup_logging("service-ai-workflow")
        logger.info("Running Chargemaster Pipeline with CSV file: %s", csv_file_path)

        result = self.pipeline.run({"csv_converter": {"sources": [csv_file_path]}})

        logger.info("Chargemaster Pipeline Result: %s", result)  # Debug statement

        return result

    def get_pipeline(self) -> Pipeline:
        """Return the underlying Haystack pipeline."""
        return self.pipeline
