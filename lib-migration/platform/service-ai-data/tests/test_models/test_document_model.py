"""Test cases for document-related Pydantic models."""

import pytest
from pydantic import ValidationError

from app.models.document import (
    BulkDeleteRequest,
    BulkDocumentCreateItem,
    BulkDocumentError,
    BulkDocumentResponse,
    BulkDocumentUpdateItem,
    CreateDocumentRequest,
    DocListResponse,
    DocPropertiesResponse,
    DocumentCreateResponse,
    DocumentDeleteResponse,
    DocumentUpdateResponse,
)


def test_doc_list_response_valid():
    """Test that DocListResponse accepts a list of documents."""
    payload = [{"id": "1", "title": "A"}, {"id": "2", "title": "B"}]
    m = DocListResponse(docs=payload)
    assert m.docs == payload


def test_doc_list_response_invalid_type():
    """Test that DocListResponse raises ValidationError for non-list input."""
    with pytest.raises(ValidationError):
        DocListResponse(docs={"id": "1"})  # not a list


def test_doc_properties_response_valid():
    """Test that DocPropertiesResponse accepts a dictionary of properties."""
    props = {"author": "Ada", "pages": 10}
    m = DocPropertiesResponse(properties=props)
    assert m.properties == props


def test_create_document_request_requires_dict():
    """Test that CreateDocumentRequest requires a dictionary for document_body."""
    m = CreateDocumentRequest(document_body={"a": 1})
    assert m.document_body == {"a": 1}
    with pytest.raises(ValidationError):
        CreateDocumentRequest(document_body=[("a", 1)])  # not a dict


def test_document_create_response_valid():
    """Test that DocumentCreateResponse accepts valid fields."""
    m = DocumentCreateResponse(doc_id="abc", index="idx", version=3, result="created")
    assert m.doc_id == "abc"
    assert m.index == "idx"
    assert m.version == 3
    assert m.result == "created"


def test_document_update_response_default_message():
    """Test that DocumentUpdateResponse has a default success message."""
    m = DocumentUpdateResponse()
    assert m.message == "Document updated successfully"


def test_document_delete_response_default_message():
    """Test that DocumentDeleteResponse has a default success message."""
    m = DocumentDeleteResponse()
    assert m.message == "Document deleted successfully"


def test_bulk_document_error_accepts_alias_and_optional_fields():
    """Test that BulkDocumentError accepts _id alias and optional fields."""
    # Input using alias _id
    m = BulkDocumentError(_id="doc_123", error="version_conflict", message="boom")
    assert m.doc_id == "doc_123"
    assert m.error == "version_conflict"
    assert m.message == "boom"

    # Dump using alias
    dumped = m.model_dump(by_alias=True)
    assert dumped["_id"] == "doc_123"
    assert "doc_id" not in dumped


def test_bulk_document_error_optional_fields_absent():
    """Test that BulkDocumentError can be created without optional fields."""
    m = BulkDocumentError(_id="doc_123")
    assert m.doc_id == "doc_123"
    assert m.error is None
    assert m.message is None


def test_bulk_document_update_item_alias_roundtrip():
    """Test that BulkDocumentUpdateItem accepts _id alias and dumps correctly."""
    item = BulkDocumentUpdateItem(_id="x1", body={"title": "New"})
    assert item.doc_id == "x1"
    assert item.body == {"title": "New"}
    dumped = item.model_dump(by_alias=True)
    assert dumped["_id"] == "x1"
    assert dumped["body"] == {"title": "New"}
    assert "doc_id" not in dumped


def test_bulk_document_update_response_with_errors():
    """Test that BulkDocumentUpdateResponse handles errors correctly."""
    err = BulkDocumentError(_id="doc_1", error="conflict", message="vconf")
    resp = BulkDocumentResponse(
        success=2, created=1, updated=1, deleted=0, failed=1, errors=[err]
    )
    assert resp.success == 2
    assert resp.created == 1
    assert resp.updated == 1
    assert resp.failed == 1
    assert len(resp.errors) == 1
    assert resp.errors[0].doc_id == "doc_1"


def test_bulk_delete_request_requires_list_of_str():
    """Test that BulkDeleteRequest requires a list of document IDs."""
    r = BulkDeleteRequest(doc_ids=["a", "b"])
    assert r.doc_ids == ["a", "b"]
    with pytest.raises(ValidationError):
        BulkDeleteRequest(doc_ids="a,b")  # not a list


def test_bulk_delete_response_valid():
    """Test that BulkDeleteResponse accepts valid fields."""
    r = BulkDocumentResponse(
        success=1, created=0, updated=0, deleted=1, failed=0, errors=[]
    )
    assert r.success == 1
    assert r.deleted == 1
    assert r.failed == 0
    assert r.errors == []


def test_bulk_document_error_schema_contains_example():
    """Test that BulkDocumentError schema contains example."""
    schema = BulkDocumentError.model_json_schema()
    # json_schema_extra was provided with key "example"
    assert "example" in schema
    assert schema["example"]["doc_id"] == "doc_123"


def test_bulk_document_update_item_schema_contains_example():
    """Test that BulkDocumentUpdateItem schema contains example."""
    schema = BulkDocumentUpdateItem.model_json_schema()
    assert "example" in schema
    assert schema["example"]["_id"] == "doc_123"


def test_bulk_document_update_response_schema_contains_example():
    """Test that BulkDocumentUpdateResponse schema contains example."""
    schema = BulkDocumentResponse.model_json_schema()
    assert "example" in schema
    assert schema["example"]["success"] == 2


def test_bulk_document_create_item_valid():
    """Test that BulkDocumentCreateItem accepts a valid body dict."""
    payload = {"title": "New Title", "content": "Initial content", "status": "draft"}
    m = BulkDocumentCreateItem(body=payload)
    assert m.body == payload


def test_bulk_document_create_item_invalid_type():
    """Test that BulkDocumentCreateItem raises ValidationError for non-dict input."""
    with pytest.raises(ValidationError):
        BulkDocumentCreateItem(body=["invalid", "list"])


def test_bulk_document_create_item_schema_contains_example():
    """Test that BulkDocumentCreateItem schema contains example."""
    schema = BulkDocumentCreateItem.model_json_schema()
    assert "example" in schema
    assert schema["example"]["body"]["title"] == "New Title"
