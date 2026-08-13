"""Schemas for document management operations in the service AI data application."""

from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class DocListResponse(BaseModel):
    """Schema for the response of getting all documents in an index."""

    docs: list[dict[str, Any]] = Field(
        ..., description="List of documents in the index."
    )


class DocPropertiesResponse(BaseModel):
    """Schema for the response of getting properties of a specific document."""

    properties: dict[str, Any] = Field(
        ..., description="Key-value pairs of document properties."
    )


class CreateDocumentRequest(BaseModel):
    """Schema for creating a new document in an index."""

    document_body: dict[str, Any] = Field()


class DocumentCreateResponse(BaseModel):
    """Schema for the response after creating a document."""

    doc_id: str
    index: str
    version: int
    result: str


class DocumentUpdateResponse(BaseModel):
    """Schema for the response after updating a document."""

    message: str = "Document updated successfully"


class DocumentDeleteResponse(BaseModel):
    """Schema for the response after deleting a document."""

    message: str = "Document deleted successfully"


class BulkDocumentError(BaseModel):
    """Schema for errors in bulk document operations."""

    doc_id: str = Field(..., alias="_id")
    error: str | None = None
    message: str | None = None

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "doc_id": "doc_123",
                "error": "version_conflict",
                "message": "Document version conflict",
            }
        }
    )


class BulkDocumentResponse(BaseModel):
    """Schema for the response of bulk document update operations."""

    success: int
    created: int
    updated: int
    deleted: int
    failed: int
    errors: list[BulkDocumentError]

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "success": 2,
                "created": 1,
                "updated": 1,
                "failed": 1,
                "errors": [
                    {
                        "doc_id": "doc_123",
                        "error": "version_conflict",
                        "message": "Document version conflict",
                    }
                ],
            }
        }
    )


class BulkDocumentUpdateItem(BaseModel):
    """Schema for an individual item in a bulk document update request."""

    doc_id: str = Field(..., alias="_id")
    body: dict

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "_id": "doc_123",
                "body": {
                    "title": "New Title",
                    "content": "Updated text",
                    "status": "active",
                },
            }
        }
    )


class BulkDocumentCreateItem(BaseModel):
    """Schema for an individual item in a bulk document create request."""

    body: dict = Field(
        ..., description="Document properties to be created in Elasticsearch."
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "body": {
                    "title": "New Title",
                    "content": "Initial content",
                    "status": "draft",
                }
            }
        }
    )


class BulkDeleteRequest(BaseModel):
    """Schema for a bulk delete request."""

    doc_ids: list[str]
