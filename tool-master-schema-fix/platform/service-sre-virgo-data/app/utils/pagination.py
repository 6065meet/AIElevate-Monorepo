"""Pagination utilities for API responses."""

from typing import Generic, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class PaginationParams(BaseModel):
    """Query parameters for pagination."""

    page: int = Field(default=1, ge=1, description="Page number (1-indexed)")
    page_size: int = Field(
        default=50, ge=1, le=1000, description="Number of items per page"
    )
    sort_by: str | None = Field(
        default=None,
        description=(
            "Field name(s) to sort by. "
            "Use comma-separated for multiple fields: 'name,created_at'"
        ),
    )
    sort_order: str = Field(
        default="asc",
        description=(
            "Sort order(s): 'asc' or 'desc'. "
            "Use comma-separated to match sort_by fields: 'asc,desc'"
        ),
        pattern="^(asc|desc)(,(asc|desc))*$",
    )

    @property
    def skip(self) -> int:
        """Calculate offset for database query."""
        return (self.page - 1) * self.page_size

    @property
    def limit(self) -> int:
        """Get limit for database query."""
        return self.page_size


class PaginatedResponse(BaseModel, Generic[T]):
    """Generic paginated response wrapper."""

    items: list[T] = Field(description="List of items for current page")
    total: int = Field(description="Total number of items across all pages")
    page: int = Field(description="Current page number")
    page_size: int = Field(description="Number of items per page")
    total_pages: int = Field(description="Total number of pages")

    @classmethod
    def create(
        cls, items: list[T], total: int, page: int, page_size: int
    ) -> "PaginatedResponse[T]":
        """Create paginated response with calculated values.

        Args:
            items: List of items for current page
            total: Total count of all items
            page: Current page number
            page_size: Items per page

        Returns:
            PaginatedResponse instance

        """
        total_pages = (total + page_size - 1) // page_size if page_size > 0 else 0
        return cls(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )
