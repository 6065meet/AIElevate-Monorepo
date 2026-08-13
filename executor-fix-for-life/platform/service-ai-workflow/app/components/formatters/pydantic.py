"""Formatters for chargemaster data."""

from haystack import Document
from haystack.dataclasses import ChatMessage
from library_ai_logging.logging_config import setup_logging
from pydantic import BaseModel

from app.observability import described_component as component

logger = setup_logging()


@component
class PydanticModelToJson:
    """Node to convert Pydantic models to raw LLM output."""

    @component.output_types(documents=list[Document])
    def run(self, entities: list[BaseModel]) -> dict[str, list[Document]]:
        """Convert raw data dicts to Pydantic models of type T."""
        documents: list[Document] = []
        for entity in entities:
            try:
                m = entity.model_dump_json()
                documents.append(Document(content=m))
            except Exception as e:
                # Log and skip invalid entries
                logger.warn(
                    f"Failed to convert to JSON from {entity.__class__.__name__}: {e}"
                )
                continue

        return {"documents": documents}


@component
class JsonToPydanticModel:
    """Node to convert raw LLM output to Pydantic models."""

    def __init__(self, model_class: type[BaseModel]) -> None:
        """Initialize the converter node with the model class to use."""
        self.model_class = model_class

    @component.output_types(entities=list[BaseModel])
    def run(self, messages: list[ChatMessage]) -> dict[str, list[BaseModel]]:
        """Convert raw data dicts to Pydantic models of type T."""
        entities: list[BaseModel] = []
        for msg in messages:
            try:
                if not msg.text:
                    continue
                m = self.model_class.model_validate_json(msg.text)
                entities.append(m)
            except Exception as e:
                # Log and skip invalid entries
                logger.warn(f"Failed to convert to {self.model_class.__name__}: {e}")
                continue

        return {"entities": entities}
