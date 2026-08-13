"""Debug script to test metadata extraction from JSON schema."""

import json
import os
import pprint


def _extract_custom_schema_metadata(schema: dict):
    """Extract selected custom schema metadata for downstream consumers."""
    root_metadata: dict[str, object] = {}
    field_metadata: dict[str, dict[str, object]] = {}

    def build_metadata(node: dict) -> dict[str, object]:
        metadata: dict[str, object] = {}

        x_discovery = node.get("x-discovery")
        if isinstance(x_discovery, dict):
            semantic_type = x_discovery.get("semantic_type")
            if isinstance(semantic_type, str) and semantic_type:
                metadata["semantic_type"] = semantic_type

            relationships = x_discovery.get("relationships")
            if isinstance(relationships, dict):
                privacy_level = relationships.get("privacy_level")
                if isinstance(privacy_level, str) and privacy_level:
                    metadata["privacy_level"] = privacy_level

        x_collection = node.get("x-collection")
        if isinstance(x_collection, dict):
            source = x_collection.get("source")
            if isinstance(source, str) and source:
                metadata["source"] = source

            mappings = x_collection.get("mappings")
            if isinstance(mappings, list) and mappings:
                metadata["mappings"] = mappings

            sql_statements = x_collection.get("sql-statements")
            if isinstance(sql_statements, dict) and sql_statements:
                metadata["sql-statements"] = sql_statements

            query = x_collection.get("query")
            if isinstance(query, dict) and query:
                metadata["query"] = query

            query_specs = x_collection.get("query-specs")
            if isinstance(query_specs, dict) and query_specs:
                metadata["query-specs"] = query_specs

            sql = x_collection.get("sql")
            if isinstance(sql, str) and sql:
                metadata["sql"] = sql

        return metadata

    def visit(node: object, path: list[str]) -> None:
        if not isinstance(node, dict):
            return

        metadata = build_metadata(node)
        if metadata and path:
            field_metadata[".".join(path)] = metadata

        properties = node.get("properties")
        if isinstance(properties, dict):
            for name, child in properties.items():
                visit(child, path + [name])

        items = node.get("items")
        if isinstance(items, dict):
            visit(items, path)

    visit(schema, [])
    root_metadata.update(build_metadata(schema))

    return root_metadata, field_metadata


root_dir = "/Users/ankit.patel/github-projects/tool-master-schema-fix"
schema_rel_path = "platform/library-schemas-common/master_schema/master_schema.json"
schema_path = os.path.join(root_dir, schema_rel_path)

with open(schema_path) as f:
    schema = json.load(f)

root, field = _extract_custom_schema_metadata(schema)
print("MISC.ENCOUNTER_BOOTSTRAP:")
pprint.pprint(field.get("misc.encounter_bootstrap"))
print("\nMISC.DENIED_CLAIMS:")
pprint.pprint(field.get("misc.denied_claims"))
