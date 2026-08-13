"""Schemas for index-related operations in the service AI data application."""

from pydantic import BaseModel, Field


class IndexResponse(BaseModel):
    """Schema for the response of getting all indices."""

    indices: list[str] = Field(..., description="List of Elasticsearch indices.")


class MappingResponse(BaseModel):
    """Schema for the response of getting index mapping."""

    mapping: dict = Field(..., description="Mapping of the specified index.")
