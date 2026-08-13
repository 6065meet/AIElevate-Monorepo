# Master Schema JSON Schema Decoration

## 1. Overview
The Master Schema JSON Schema Decoration epic facilitates the transition from hardcoded data collection logic to a declarative, schema-driven architecture. By decorating our central JSON Schema with collection and discovery metadata, we create a single source of truth for Elasticsearch mappings, data sourcing, and automated field discovery in new EHR systems.

## 2. Design Principles
### 2.1. JSON Schema as Single Source of Truth
Consolidates documentation, ES mappings, validation logic, and data collection queries into a single definition. This eliminates "documentation drift" and ensures that our pipeline always aligns with the schema.

### 2.2. Schema Decoration Pattern
Utilizes custom JSON Schema vocabularies (`x-collection` and `x-discovery`) to attach metadata directly to field definitions. This approach separates the "what" (structure) from the "how" (collection) and "where" (discovery).

### 2.3. Minimal Pipeline Modifications
By making components "schema-aware," we can add or modify fields by updating the JSON Schema rather than refactoring Python code.

## 3. Schema Decorators
The integration centers around two primary extension properties:

### 3.1. x-collection: Data Sourcing Metadata
The `x-collection` property describes how a field is currently retrieved or derived in the pipeline.

| Property | Type | Description | Example |
| :--- | :--- | :--- | :--- |
| `source` | string | Origin of the data (input, MSSQL, computed, ES) | `MSSQL` |
| `sql_table` | string | Source database table | `dbo.claims` |
| `sql_column` | string | Source database column | `patient_first_name` |
| `query` | object | Structured query definition (SELECT/FROM/WHERE) | See Query Spec |
| `sql` | string | Raw SQL template with placeholders | `SELECT * FROM ... WHERE id = '{ID}'` |

### 3.2. x-discovery: Field Discovery Hints
The `x-discovery` property provides hints for LLMs and automated tools to identify equivalent fields in new, unfamiliar data sources.

| Category | Properties | Description |
| :--- | :--- | :--- |
| **Identity** | `semantic_type`, `alternative_names` | High-level category (e.g., `person_name`) and synonyms. |
| **Description** | `description_for_llm` | Detailed context to help an LLM understand the field's purpose. |
| **SQL Hints** | `sql_hints.column_patterns`, `sql_hints.table_patterns` | Naming patterns to look for in a target database. |
| **REST Hints** | `rest_hints.endpoint_patterns`, `rest_hints.json_path_patterns` | Patterns for API endpoint and JSON response discovery. |
| **Validation** | `validation_hints.regex`, `validation_hints.business_rules` | Rules to verify if a discovered field contains the expected data. |

## 4. Backend Architecture
The implementation relies on two core Python modules that bridge the JSON Schema with the execution layer.

### 4.1. SchemaQueryBuilder
The `SchemaQueryBuilder` is the engine responsible for rendering executable SQL from schema metadata.
*   **Model Loading**: Uses `importlib` to dynamically load generated Pydantic models containing the `SCHEMA_FIELD_METADATA`.
*   **Placeholder Substitution**: Replaces placeholders in templates (e.g., `{claim_id}`) with runtime values.
*   **Case Normalization**: Automatically supports both `{param}` and `{PARAM}` placeholder naming conventions.
*   **Query Spec Rendering**: Can assemble full SQL queries from structured JSON objects containing `select`, `from`, `joins`, and `where` lists.

### 4.2. SchemaAwareRetrieverNode
A base class for Haystack workflow components that simplifies database interactions.
*   **`query_from_schema()`**: Automatically builds and executes a query based on a provided `schema_path`.
*   **`execute_named_statement()`**: Executes root-level statements defined in the schema (e.g., complex bootstrap queries).
*   **Client Management**: Manages shared `DataServiceClient` instances and `SchemaQueryBuilder` state.

## 5. Implementation Examples

### 5.1. Schema Decoration Example
```json
{
  "firstName": {
    "type": "string",
    "x-collection": {
      "source": "MSSQL",
      "sql_table": "dbo.claims",
      "sql_column": "patient_first_name"
    },
    "x-discovery": {
      "semantic_type": "person_name",
      "alternative_names": ["first_name", "given_name"],
      "description_for_llm": "Patient's legal first name on medical records."
    }
  }
}
```

### 5.2. Refactored Retriever Node
```python
class EncounterRetrieverNode(SchemaAwareRetrieverNode):
    """Refactored node that uses schema metadata instead of hardcoded SQL."""
    schema_path = "misc.encounter_bootstrap"

    async def run_async(self, claim_id: str, connection_id: str):
        # The query is automatically built from 'misc.encounter_bootstrap' metadata
        rows = await self.query_from_schema(
            connection_id=connection_id,
            claim_id=claim_id
        )
        return {"rows": rows}
```

## 6. Implementation Workflow
1.  **Schema Definition**: Update `master_schema.json` with `x-collection` and `x-discovery` metadata.
2.  **Model Generation**: Run the Pydantic generator to serialize metadata into Python.
3.  **Node Refactoring**: Update components to inherit from `SchemaAwareRetrieverNode`.
4.  **Verification**: Confirm that the generated SQL matches the legacy hardcoded queries via unit tests.
