"""Models for Elasticsearch queries and search responses."""

from typing import Any, Literal

from pydantic import BaseModel, Field, RootModel


class ElasticsearchQuery(RootModel[dict[str, Any]]):
    """Generic wrapper for raw Elasticsearch query."""

    class Config:
        """Allow any extra fields in the query."""

        json_schema_extra = {
            "example": {"query": {"match": {"title": "example"}}, "size": 10}
        }


class Hit(BaseModel):
    """Schema for an individual search hit in Elasticsearch."""

    index: str = Field(..., alias="_index")
    id: str = Field(..., alias="_id")
    score: float | None = Field(None, alias="_score")
    source: dict[str, Any] = Field(..., alias="_source")
    inner_hits: dict[str, Any] | None = Field(None, alias="_inner_hits")
    sort: list[Any] | None = None

    class Config:
        """Configuration for the Hit model."""

        populate_by_name = True  # So you can access .index, .id, etc.
        allow_population_by_field_name = True  # Optional, but helps for serialization


class HitsMetadata(BaseModel):
    """Metadata for search hits in Elasticsearch."""

    total: dict[str, Any]
    max_score: float | None
    hits: list[Hit]


class ElasticsearchSearchResponse(BaseModel):
    """Schema for the response of an Elasticsearch search operation."""

    hits: HitsMetadata

    class Config:
        """Configuration for the ElasticsearchSearchResponse model."""

        extra = "allow"

        json_schema_extra = {
            "example": {
                "hits": {
                    "total": {"value": 100, "relation": "eq"},
                    "max_score": 1.0,
                    "hits": [
                        {
                            "_index": "my-index",
                            "_id": "abc123",
                            "_score": 1.0,
                            "_source": {
                                "title": "Example doc",
                                "content": "Some content",
                            },
                        }
                    ],
                }
            }
        }


class FieldSearchRequest(BaseModel):
    """Schema for searching a single field in Elasticsearch."""

    path: str = Field(
        ..., description="Exact field path, e.g., 'encounters.codes.type.keyword'"
    )
    operator: Literal["term", "terms", "match"] = Field(
        "term", description="Search operator to apply to the field"
    )
    value: Any = Field(..., description="Value to match (list for 'terms')")
    fuzziness: Literal["AUTO"] | int | None = Field(
        None, description="Fuzziness for match operator; ignored for term/terms"
    )
    case_insensitive: bool = Field(
        True, description="Case-insensitive for 'term' queries"
    )
    size: int = Field(20, ge=0, description="Number of results to return")
    from_: int = Field(0, alias="from", ge=0, description="Pagination offset")


class ByQueryFailure(BaseModel):
    """Schema for a single failure in a by-query operation."""

    index: str | None = None
    shard: int | None = None
    status: int | None = None
    type: str | None = None
    reason: str | None = None


class ByQueryResponse(BaseModel):
    """Schema for the response of a by-query operation."""

    success: bool
    deleted: int | None = None
    updated: int | None = None
    total: int
    batches: int
    noops: int
    version_conflicts: int
    timed_out: bool
    failures: list[ByQueryFailure] = []
