"""Tests for Query Related Models."""

import pytest
from pydantic import ValidationError

from app.models.query import (
    ByQueryFailure,
    ByQueryResponse,
    ElasticsearchQuery,
    ElasticsearchSearchResponse,
    FieldSearchRequest,
    Hit,
    HitsMetadata,
)


def test_elasticsearch_query_rootmodel_accepts_dict_and_dumps_raw():
    """Test that ElasticsearchQuery accepts a dict and dumps raw query."""
    payload = {"query": {"match": {"title": "example"}}, "size": 10}
    q = ElasticsearchQuery(payload)
    # RootModel should wrap the dict; in Pydantic v2 .root holds the payload
    assert getattr(q, "root", payload) == payload
    # model_dump() for RootModel returns the wrapped value in v2
    assert q.model_dump() == payload


def test_elasticsearch_query_schema_contains_example():
    """Test that ElasticsearchQuery schema contains example."""
    schema = ElasticsearchQuery.model_json_schema()
    assert "example" in schema
    assert schema["example"]["size"] == 10


def test_hit_accepts_es_aliases_and_roundtrips_with_aliases():
    """Test that Hit accepts Elasticsearch aliases and dumps correctly."""
    h = Hit(
        _index="my-index",
        _id="abc123",
        _score=1.5,
        _source={"title": "t"},
        sort=[1, "a"],
    )
    assert h.index == "my-index"
    assert h.id == "abc123"
    assert h.score == 1.5
    assert h.source == {"title": "t"}
    assert h.sort == [1, "a"]
    dumped = h.model_dump(by_alias=True)
    assert dumped["_index"] == "my-index"
    assert dumped["_id"] == "abc123"
    assert dumped["_score"] == 1.5
    assert dumped["_source"] == {"title": "t"}
    assert "index" not in dumped
    assert "id" not in dumped


def test_hitsmetadata_valid_with_hits_list():
    """Test that HitsMetadata accepts valid hits list and metadata."""
    h1 = Hit(_index="idx", _id="1", _source={"a": 1})
    h2 = Hit(_index="idx", _id="2", _source={"a": 2}, _score=0.9)
    meta = HitsMetadata(
        total={"value": 2, "relation": "eq"}, max_score=1.0, hits=[h1, h2]
    )
    assert meta.total["value"] == 2
    assert meta.max_score == 1.0
    assert len(meta.hits) == 2
    assert meta.hits[0].id == "1"


def test_elasticsearch_search_response_accepts_extra_fields_and_embeds_hits():
    """Test that ElasticsearchSearchResponse accepts extra fields and embeds hits."""
    h = Hit(_index="idx", _id="1", _source={"a": 1})
    meta = HitsMetadata(total={"value": 1, "relation": "eq"}, max_score=1.0, hits=[h])
    # extra="allow" should permit additional top-level fields like took/shards
    resp = ElasticsearchSearchResponse(
        hits=meta, took=5, _shards={"total": 1, "successful": 1, "failed": 0}
    )
    assert resp.hits.total["value"] == 1
    # The extra fields should be present in model_dump()
    dumped = resp.model_dump()
    assert dumped["took"] == 5
    assert dumped["_shards"]["total"] == 1


def test_elasticsearch_search_response_schema_contains_example():
    """Test that ElasticsearchSearchResponse schema contains example."""
    schema = ElasticsearchSearchResponse.model_json_schema()
    assert "example" in schema
    assert schema["example"]["hits"]["total"]["value"] == 100


def test_field_search_request_defaults_and_alias_from():
    """Test that FieldSearchRequest defaults and alias for 'from' work correctly."""
    m = FieldSearchRequest(path="encounters.codes.type.keyword", value="OBS")
    assert m.operator == "term"
    assert m.case_insensitive is True
    assert m.size == 20
    assert m.from_ == 0
    dumped = m.model_dump(by_alias=True)
    assert "from" in dumped and dumped["from"] == 0
    assert "from_" not in dumped


def test_field_search_request_accepts_fuzziness_auto_and_int():
    """Test that FieldSearchRequest accepts fuzziness as 'AUTO' or an integer."""
    m1 = FieldSearchRequest(
        path="title", operator="match", value="abc", fuzziness="AUTO"
    )
    assert m1.fuzziness == "AUTO"
    m2 = FieldSearchRequest(path="title", operator="match", value="abc", fuzziness=2)
    assert m2.fuzziness == 2


def test_field_search_request_rejects_invalid_fuzziness_string():
    """Test that FieldSearchRequest raises ValidationError for invalid fuzziness."""
    with pytest.raises(ValidationError):
        FieldSearchRequest(
            path="title", operator="match", value="abc", fuzziness="AUTO2"
        )


def test_field_search_request_size_and_from_must_be_non_negative():
    """Test that FieldSearchRequest size and from must be non-negative."""
    with pytest.raises(ValidationError):
        FieldSearchRequest(path="p", value="v", size=-1)
    with pytest.raises(ValidationError):
        FieldSearchRequest(path="p", value="v", **{"from": -5})


def test_by_query_response_minimal_delete_success():
    """ByQueryResponse accepts minimal successful DELETE payload and exposes fields."""
    resp = ByQueryResponse(
        success=True,
        deleted=3,
        total=3,
        batches=1,
        noops=0,
        version_conflicts=0,
        timed_out=False,
    )
    assert resp.success is True
    assert resp.deleted == 3
    assert resp.updated is None
    assert resp.total == 3
    assert resp.batches == 1
    assert resp.noops == 0
    assert resp.version_conflicts == 0
    assert resp.timed_out is False
    # failures should default to empty list
    assert isinstance(resp.failures, list)
    assert resp.failures == []


def test_by_query_response_minimal_update_success():
    """ByQueryResponse accepts minimal successful UPDATE payload and exposes fields."""
    resp = ByQueryResponse(
        success=True,
        updated=7,
        total=7,
        batches=2,
        noops=1,
        version_conflicts=0,
        timed_out=False,
    )
    assert resp.success is True
    assert resp.updated == 7
    assert resp.deleted is None
    assert resp.total == 7
    assert resp.batches == 2
    assert resp.noops == 1
    assert resp.version_conflicts == 0
    assert resp.timed_out is False


def test_by_query_response_with_failures_roundtrips():
    """ByQueryResponse accepts failures list and round-trips via model_dump()."""
    failure = ByQueryFailure(
        index="my-index",
        shard=0,
        status=409,
        type="version_conflict_engine_exception",
        reason="Version conflict, document already deleted",
    )
    resp = ByQueryResponse(
        success=False,
        deleted=0,
        total=2,
        batches=1,
        noops=0,
        version_conflicts=2,
        timed_out=False,
        failures=[failure],
    )
    assert resp.success is False
    assert len(resp.failures) == 1
    dumped = resp.model_dump()
    assert dumped["version_conflicts"] == 2
    assert dumped["failures"][0]["index"] == "my-index"
    assert dumped["failures"][0]["status"] == 409
    assert dumped["failures"][0]["type"] == "version_conflict_engine_exception"


def test_by_query_response_schema_contains_expected_properties():
    """Schema for ByQueryResponse contains key properties (generic delete/update)."""
    schema = ByQueryResponse.model_json_schema()
    props = schema.get("properties", {})
    for key in [
        "success",
        "deleted",
        "updated",
        "total",
        "batches",
        "noops",
        "version_conflicts",
        "timed_out",
        "failures",
    ]:
        assert key in props


def test_by_query_failure_optionals_and_validation():
    """ByQueryFailure allows optional fields and validates types."""
    # Only provide a reason; all other fields optional
    f = ByQueryFailure(reason="some error")
    assert f.reason == "some error"
    assert f.index is None
    assert f.status is None

    # status must be an int (non-numeric strings should fail)
    with pytest.raises(ValidationError):
        ByQueryFailure(status="not-an-int")
