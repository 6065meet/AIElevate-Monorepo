# Quick Start: Creating a New Schema-Driven Retriever Node

## Complete Step-by-Step Example

This example shows how to create a complete retriever node using the new schema-driven system.

### Scenario

You want to add retrieval for a new entity: **Support Notes** with schema path `clinical.support_notes.entry`

## Step 1: Define the Schema Metadata

Create `library-schemas-common/master_schema/entities/support_notes_entry.json`:

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "$id": "https://ailevate.com/schemas/entities/support_notes_entry.json",
  "title": "Support Notes Entry",
  "description": "Support notes for a patient visit",
  "type": "object",
  "x-collection": {
    "source": "MSSQL",
    "table": "dbo.support_notes",
    "columns": {
      "note_id": "note_id",
      "person_id": "person_id",
      "visit_id": "visit_id",
      "note_text": "note_text",
      "note_date": "note_date",
      "note_type": "note_type"
    },
    "filters": {
      "person": "person_id = '{person_id}'",
      "visit": "visit_id = '{visit_id}'"
    },
    "order_by": "note_date DESC"
  },
  "properties": {
    "note_id": {
      "type": "string",
      "description": "Unique note identifier"
    },
    "person_id": {
      "type": "string",
      "description": "Person/patient identifier"
    },
    "visit_id": {
      "type": "string",
      "description": "Visit/encounter identifier"
    },
    "note_text": {
      "type": "string",
      "description": "The support note content"
    },
    "note_date": {
      "type": "string",
      "format": "date-time",
      "description": "Date and time the note was created"
    },
    "note_type": {
      "type": "string",
      "description": "Type of support note (e.g., 'CLINICAL', 'ADMIN')"
    }
  }
}
```

## Step 2: Create the Pydantic Model

Create or update `app/models/support_notes.py`:

```python
"""Pydantic models for support notes data."""

from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class SupportNotesEntry(BaseModel):
    """A single support note entry for a patient visit."""

    model_config = ConfigDict(extra="forbid")

    note_id: str = Field(..., description="Unique note identifier")
    person_id: str = Field(..., description="Person/patient identifier")
    visit_id: str = Field(..., description="Visit/encounter identifier")
    note_text: str = Field(..., description="The support note content")
    note_date: datetime = Field(..., description="Date and time the note was created")
    note_type: str = Field(..., description="Type of support note (CLINICAL, ADMIN, etc)")
    
    @classmethod
    def from_database_row(cls, row: dict) -> "SupportNotesEntry":
        """Convert database row to model instance.
        
        Handles type conversions if needed.
        """
        return cls(**row)
```

## Step 3: Register the Model

Update `app/utils/model_registry_init.py` to include:

```python
def initialize_model_registry() -> None:
    """Initialize the global model registry with available Pydantic models."""
    # ... existing registrations ...
    
    # Register support notes model
    try:
        from app.models.support_notes import SupportNotesEntry
        SchemaAwareRetrieverNode.register_model(
            "clinical.support_notes.entry", SupportNotesEntry
        )
    except ImportError:
        pass
```

## Step 4: Create the Retriever Node

Create `app/pipelines/support/gateways.py`:

```python
"""Support notes retrieval gateway node."""

from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component
from app.utils.schema_aware_retriever import SchemaAwareRetrieverNode

logger = setup_logging()


@component
class SupportNotesRetrieverNode(SchemaAwareRetrieverNode):
    """Node to retrieve support notes for a patient visit."""

    schema_path = "clinical.support_notes.entry"
    entity_name = "Support Notes"

    @component.output_types(notes=list[dict[str, Any]])
    def run(
        self, person_id: str, visit_id: str, connection_id: str
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(notes=list[dict[str, Any]])
    async def run_async(
        self,
        person_id: str,
        visit_id: str,
        connection_id: str,
    ) -> dict[str, Any]:
        """Retrieve support notes using SchemaQueryBuilder.

        Args:
            person_id: Person/patient identifier
            visit_id: Visit/encounter identifier
            connection_id: Database connection identifier

        Returns:
            Dictionary containing 'notes' list of support note records

        Raises:
            RuntimeError: If query execution fails
        """
        logger.info(
            f"Retrieving support notes for person_id={person_id}, visit_id={visit_id}"
        )

        # Use query_from_schema for typed validation and retrieval
        # Returns list[SupportNotesEntry] if model is registered (most of the time)
        # Falls back to list[dict] if model not yet registered
        records = await self.query_from_schema(
            connection_id=connection_id,
            person_id=person_id,
            visit_id=visit_id,
        )

        # Convert Pydantic models to dicts for backwards compatibility
        notes = [
            r.model_dump() if hasattr(r, "model_dump") else r for r in records
        ]

        logger.info(f"Retrieved {len(notes)} support notes")
        return {"notes": notes}
```

## Step 5: Use in a Pipeline

Create `app/pipelines/support/pipeline.py`:

```python
"""Support notes retrieval pipeline."""

from haystack import Pipeline, component, default_to_dict

from app.pipelines.support.gateways import SupportNotesRetrieverNode
from app.observability import described_component


@described_component
class SupportPipeline:
    """Pipeline for retrieving support notes."""

    def __init__(self):
        """Initialize pipeline components."""
        self.retriever = SupportNotesRetrieverNode()

    @component
    def to_dict(self) -> dict:
        """Serialize to dictionary."""
        return default_to_dict(self)

    def build(self) -> Pipeline:
        """Build the pipeline."""
        pipeline = Pipeline()
        pipeline.add_component("retriever", self.retriever)
        return pipeline


async def retrieve_support_notes(
    person_id: str, visit_id: str, connection_id: str
) -> dict:
    """Convenience function to retrieve support notes.

    Args:
        person_id: Patient identifier
        visit_id: Visit identifier
        connection_id: Database connection identifier

    Returns:
        Dictionary with 'notes' containing list of support note records
    """
    support_pipeline = SupportPipeline()
    pipeline = support_pipeline.build()

    result = await pipeline.run(
        {
            "retriever": {
                "person_id": person_id,
                "visit_id": visit_id,
                "connection_id": connection_id,
            }
        }
    )

    return result["retriever"]["notes"]
```

## Step 6: Write Tests

Create `tests/test_components/test_support_notes_retriever.py`:

```python
"""Tests for SupportNotesRetrieverNode."""

import pytest
from unittest.mock import AsyncMock, MagicMock

from app.pipelines.support.gateways import SupportNotesRetrieverNode


@pytest.mark.asyncio
async def test_support_notes_retriever_success():
    """Test successful retrieval of support notes."""
    # Mock the data client
    mock_client = MagicMock()
    mock_client.execute_sql = AsyncMock(
        return_value={
            "rows": [
                {
                    "note_id": "NOTE001",
                    "person_id": "PERSON123",
                    "visit_id": "VISIT456",
                    "note_text": "Patient doing well",
                    "note_date": "2024-01-15 10:30:00",
                    "note_type": "CLINICAL",
                },
                {
                    "note_id": "NOTE002",
                    "person_id": "PERSON123",
                    "visit_id": "VISIT456",
                    "note_text": "Follow up scheduled",
                    "note_date": "2024-01-15 11:00:00",
                    "note_type": "ADMIN",
                },
            ]
        }
    )

    # Create retriever node with mock client
    retriever = SupportNotesRetrieverNode(data_client=mock_client)

    # Run the node
    result = await retriever.run_async(
        person_id="PERSON123",
        visit_id="VISIT456",
        connection_id="test_conn",
    )

    # Verify results
    assert "notes" in result
    assert len(result["notes"]) == 2
    assert result["notes"][0]["note_id"] == "NOTE001"
    assert result["notes"][1]["note_type"] == "ADMIN"


@pytest.mark.asyncio
async def test_support_notes_retriever_empty_result():
    """Test retrieval when no notes found."""
    mock_client = MagicMock()
    mock_client.execute_sql = AsyncMock(return_value={"rows": []})

    retriever = SupportNotesRetrieverNode(data_client=mock_client)

    result = await retriever.run_async(
        person_id="PERSON_NO_NOTES",
        visit_id="VISIT_EMPTY",
        connection_id="test_conn",
    )

    assert result["notes"] == []


@pytest.mark.asyncio
async def test_support_notes_retriever_db_error():
    """Test retriever handles database errors gracefully."""
    mock_client = MagicMock()
    mock_client.execute_sql = AsyncMock(
        side_effect=Exception("Database connection failed")
    )

    retriever = SupportNotesRetrieverNode(data_client=mock_client)

    with pytest.raises(RuntimeError, match="Support Notes retrieval failed"):
        await retriever.run_async(
            person_id="PERSON123",
            visit_id="VISIT456",
            connection_id="invalid_conn",
        )
```

## Step 7: Register in Application

Update `app/pipelines/__init__.py` or wherever pipelines are imported:

```python
from app.pipelines.support.gateways import SupportNotesRetrieverNode

# This ensures the node is available for discovery and the schema is validated
__all__ = [
    "SupportNotesRetrieverNode",
    # ... other imports
]
```

## Step 8: Deploy and Verify

1. **Schema Validation**:
   ```bash
   # Run the application
   # Check logs for:
   # "Master schema validation completed successfully"
   # "Model registry initialized"
   ```

2. **Test Retrieval**:
   ```python
   import asyncio
   from app.pipelines.support.pipeline import retrieve_support_notes
   
   async def test():
       notes = await retrieve_support_notes(
           person_id="PERSON123",
           visit_id="VISIT456",
           connection_id="prod_conn"
       )
       print(f"Retrieved {len(notes)} notes")
   
   asyncio.run(test())
   ```

3. **Verify Types**:
   ```python
   # Models should now be registered
   from app.utils.schema_aware_retriever import SchemaAwareRetrieverNode
   model = SchemaAwareRetrieverNode._model_registry.get("clinical.support_notes.entry")
   print(f"Model registered: {model}")  # Should print SupportNotesEntry class
   ```

## File Checklist

After completing all steps, verify:

- [x] `library-schemas-common/master_schema/entities/support_notes_entry.json` - Schema file exists
- [x] `app/models/support_notes.py` - Pydantic model defined
- [x] `app/utils/model_registry_init.py` - Model registered
- [x] `app/pipelines/support/gateways.py` - Retriever node created
- [x] `app/pipelines/support/pipeline.py` - Pipeline created
- [x] `tests/test_components/test_support_notes_retriever.py` - Tests written
- [x] `app/pipelines/__init__.py` - Node exported

## Common Variations

### For Complex Queries

If you have a complex query with CTEs, subqueries, or window functions, use `sql_template`:

```json
{
  "x-collection": {
    "source": "MSSQL",
    "sql_template": "WITH RecentNotes AS (...) SELECT ... FROM RecentNotes WHERE person_id = '{person_id}' AND visit_id = '{visit_id}'"
  }
}
```

Then in the node:
```python
# This will use the sql_template
records = await self.execute_schema_query(...)
```

### For Read-Only Testing

To test without the full schema setup:

```python
from app.utils.schema_query_builder import SchemaQueryBuilder
from pydantic_generated_models import master_schema

builder = SchemaQueryBuilder(master_schema.MasterSchema)
sql = builder.build_query(
    "clinical.support_notes.entry",
    person_id="PERSON123",
    visit_id="VISIT456"
)
print(sql)  # See the generated query
```

### For Gradual Migration

Keep using `execute_schema_query()` if you're not ready for models:

```python
async def run_async(self, person_id, visit_id, connection_id):
    # Old way - still works
    rows = await self.execute_schema_query(
        connection_id=connection_id,
        person_id=person_id,
        visit_id=visit_id
    )
    return {"notes": rows}
```

## Next Steps

After completing this guide:

1. Run the application and verify schema validation passes
2. Test the retriever node with real data
3. Add to pipelines as needed
4. Gradually migrate other nodes using this pattern
5. Create additional models as needed
