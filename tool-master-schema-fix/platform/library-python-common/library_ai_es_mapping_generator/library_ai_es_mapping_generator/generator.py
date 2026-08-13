"""Core JSON Schema to Elasticsearch mapping generator using jsonschematomappings."""

import copy
import json
from pathlib import Path
from typing import Any

from jsonschematomappings import JSONSchemaToMappings
from library_ai_logging import setup_logging

logger = setup_logging("library-ai-es-mapping-generator")


class EsMappingGenerator:
    """Generates Elasticsearch mappings from JSON schemas using jsonschematomappings."""

    def __init__(
        self,
        index_name: str | None = None,
        base_document_mapping: dict[str, Any] | None = None,
    ):
        """Initialize generator with optional configuration.

        Args:
            index_name: Optional index name for the mapping
            base_document_mapping: Optional base document mapping configuration

        """
        self.index_name = index_name
        self.base_document_mapping = base_document_mapping or {}

    def _should_skip_field(self, key: str, value: Any) -> bool:
        """Check if a field should be skipped during schema processing."""
        return key == "$id" and isinstance(value, str) and value.startswith("file://")

    def _load_referenced_schema(self, ref_path: Path) -> dict[str, Any]:
        """Load a referenced schema from file."""
        with open(ref_path, encoding="utf-8") as f:
            return json.load(f)

    def _resolve_json_pointer(
        self, schema: dict[str, Any], pointer: str
    ) -> dict[str, Any]:
        """Resolve a JSON Pointer path within a schema.

        Args:
            schema: The schema dictionary to traverse
            pointer: JSON Pointer path (e.g., "/properties/frequency")

        Returns:
            The resolved schema fragment

        """
        if not pointer or pointer == "#":
            return schema

        # Remove leading '#' if present
        if pointer.startswith("#"):
            pointer = pointer[1:]

        # Remove leading '/' if present
        if pointer.startswith("/"):
            pointer = pointer[1:]

        if not pointer:
            return schema

        # Split the pointer into segments
        segments = pointer.split("/")
        current = schema

        for segment in segments:
            # Decode JSON Pointer escaped characters
            segment = segment.replace("~1", "/").replace("~0", "~")

            if isinstance(current, dict):
                if segment not in current:
                    logger.warning(
                        f"JSON Pointer segment '{segment}' not found in schema"
                    )
                    return {"type": "object"}
                current = current[segment]
            elif isinstance(current, list):
                try:
                    index = int(segment)
                    if index >= len(current):
                        logger.warning(f"JSON Pointer index {index} out of bounds")
                        return {"type": "object"}
                    current = current[index]
                except ValueError:
                    logger.warning(f"Invalid array index in JSON Pointer: {segment}")
                    return {"type": "object"}
            else:
                logger.warning(
                    f"Cannot traverse JSON Pointer through non-object/array: "
                    f"{type(current)}"
                )
                return {"type": "object"}

        return current if isinstance(current, dict) else {"type": "object"}

    def _merge_referenced_schema(
        self, result: dict[str, Any], ref_schema: dict[str, Any]
    ) -> None:
        """Merge properties and type from referenced schema into result."""
        if "properties" in ref_schema:
            if "properties" not in result:
                result["properties"] = {}
            result["properties"].update(ref_schema["properties"])

        if "type" not in result and "type" in ref_schema:
            result["type"] = ref_schema["type"]

        # Preserve additionalProperties setting from referenced schema
        if "additionalProperties" in ref_schema:
            result["additionalProperties"] = ref_schema["additionalProperties"]

    def _process_ref(
        self,
        ref_value: str,
        schema_path: Path,
        stack: set[str],
        cache: dict[str, dict[str, Any]],
    ) -> dict[str, Any]:
        """Process a $ref field and return the resolved schema content."""
        # Parse the reference to separate file path and JSON Pointer
        if "#" in ref_value:
            file_ref, json_pointer = ref_value.split("#", 1)
            # Handle case where ref starts with # (same file reference)
            if not file_ref:
                # This is a same-file reference, use current schema
                logger.debug(
                    f"Processing same-file JSON Pointer reference: #{json_pointer}"
                )
                # For same-file references, we need the original schema
                # This is a limitation - we'll return a safe stub for now
                logger.warning(
                    "Same-file JSON Pointer references not fully supported yet"
                )
                return {"type": "object"}
        else:
            file_ref = ref_value
            json_pointer = ""

        ref_path = (schema_path.parent / file_ref).resolve()
        ref_path_str = str(ref_path)

        if ref_path_str in stack:
            logger.debug(
                f"Detected cyclic reference at {ref_value}; breaking recursion."
            )
            return {"type": "object"}  # Safe stub for recursive edge

        # Use cache key that includes the JSON Pointer for more specific caching
        cache_key = f"{ref_path_str}#{json_pointer}" if json_pointer else ref_path_str

        if cache_key in cache:
            # Return a copy so merges in different parents don't alias the same dict
            return copy.deepcopy(cache[cache_key])

        if not ref_path.exists():
            logger.warning(f"Referenced file not found: {ref_path}")
            return {"type": "object"}

        stack.add(ref_path_str)
        try:
            ref_schema = self._load_referenced_schema(ref_path)

            # If there's a JSON Pointer, resolve it within the loaded schema
            if json_pointer:
                logger.debug(f"Resolving JSON Pointer '{json_pointer}' in {ref_path}")
                resolved_fragment = self._resolve_json_pointer(ref_schema, json_pointer)
                # Process the resolved fragment for any nested refs
                flattened_ref = self._fix_schema_refs(
                    resolved_fragment, ref_path, stack, cache
                )
            else:
                # Process the entire schema for any nested refs
                flattened_ref = self._fix_schema_refs(
                    ref_schema, ref_path, stack, cache
                )

            cache[cache_key] = flattened_ref
            return copy.deepcopy(flattened_ref)
        except Exception as e:
            logger.error(f"Failed to flatten referenced schema '{ref_value}': {e}")
            return {"type": "object"}
        finally:
            stack.remove(ref_path_str)

    def _normalize_type_field(self, result: dict[str, Any]) -> None:
        """Convert list types to single types for jsonschematomappings compatibility."""
        if "type" not in result or not isinstance(result["type"], list):
            return

        type_list = result["type"]
        non_null_types = [t for t in type_list if t != "null"]

        if non_null_types:
            result["type"] = non_null_types[0]
            logger.debug(f"Converted list type {type_list} to {result['type']}")
        else:
            result["type"] = "string"
            logger.debug(f"Converted null-only type list {type_list} to string")

    def _ensure_object_properties(self, result: dict[str, Any]) -> None:
        """Ensure object types have properties field for jsonschematomappings."""
        if result.get("type") == "object" and "properties" not in result:
            result["properties"] = {}
            logger.debug("Added empty properties to object type")

    def _fix_schema_refs(
        self,
        schema: dict[str, Any],
        schema_path: Path,
        stack: set[str] | None = None,
        cache: dict[str, dict[str, Any]] | None = None,
    ) -> dict[str, Any]:
        """Fix schema $id and $ref fields by flattening all references.

        Creates a self-contained schema that works with jsonschematomappings
        across different operating systems.

        Args:
            schema: JSON schema dictionary
            schema_path: Path to the schema file (for resolving relative references)
            visited: Set of already processed file paths to avoid infinite recursion
            stack: Set of currently processing file paths to detect cyclic references
            cache: Dictionary to cache processed schemas

        Returns:
            schema: JSON schema dictionary

        """
        if stack is None:
            stack = set()
        if cache is None:
            cache = {}

        if isinstance(schema, dict):
            result = {}
            for key, value in schema.items():
                if self._should_skip_field(key, value):
                    logger.debug(
                        f"Removed problematic $id field: '{value}' from {schema_path}"
                    )
                    continue
                elif key == "$ref" and isinstance(value, str):
                    # Handle both simple file refs and JSON Pointer refs
                    if (
                        value.startswith("./")
                        or value.startswith("../")
                        or "#" in value
                    ):
                        ref_schema = self._process_ref(value, schema_path, stack, cache)
                        self._merge_referenced_schema(result, ref_schema)
                    else:
                        # Keep non-file references as-is (e.g., HTTP URLs)
                        result[key] = value
                elif isinstance(value, (dict, list)):
                    if isinstance(value, dict):
                        result[key] = self._fix_schema_refs(
                            value, schema_path, stack, cache
                        )
                    else:  # isinstance(value, list)
                        result[key] = [
                            (
                                self._fix_schema_refs(item, schema_path, stack, cache)
                                if isinstance(item, dict)
                                else item
                            )
                            for item in value
                        ]
                else:
                    result[key] = value

            self._normalize_type_field(result)
            self._ensure_object_properties(result)
            return result

        elif isinstance(schema, list):
            return [
                self._fix_schema_refs(item, schema_path, stack, cache)
                for item in schema
            ]
        else:
            return schema

    def _normalize_elasticsearch_formats(
        self, schema: dict[str, Any]
    ) -> dict[str, Any]:
        """Normalize Elasticsearch date formats to JSON Schema compatible formats.

        This allows the schema to use Elasticsearch date formats like
        'strict_date_optional_time||epoch_millis' while still being processable by
        jsonschematomappings library.

        Args:
            schema: JSON schema dictionary that may contain Elasticsearch date formats

        Returns:
            schema: JSON schema dictionary with normalized formats

        """

        def normalize_format(format_str: str) -> str:
            """Convert Elasticsearch date formats to JSON Schema formats."""
            # Mapping of Elasticsearch formats to JSON Schema formats
            es_to_json_formats = {
                "strict_date_optional_time": "date-time",
                "epoch_millis": "date-time",
                "strict_date": "date",
                "date_optional_time": "date-time",
                "date_time": "date-time",
                "basic_date": "date",
                "basic_date_time": "date-time",
                "year": "date-time",
                "year_month": "date-time",
                "year_month_day": "date",
            }

            # Handle compound formats like "strict_date_optional_time||epoch_millis"
            if "||" in format_str:
                # Take the first format from compound format
                primary_format = format_str.split("||")[0]
                return es_to_json_formats.get(primary_format, "date-time")

            # Single format
            return es_to_json_formats.get(format_str, format_str)

        def process_schema_recursive(obj: Any) -> Any:
            """Recursively process schema to normalize formats."""
            if isinstance(obj, dict):
                result = {}
                for key, value in obj.items():
                    if key == "type" and value == "date":
                        # Convert Elasticsearch "date" type to "string" for
                        # jsonschematomappings
                        result[key] = "string"
                        logger.debug(
                            "Converted type 'date' to 'string' for "
                            "jsonschematomappings compatibility"
                        )
                    elif key == "format" and isinstance(value, str):
                        # Store original format for later use in mapping generation
                        result["format"] = normalize_format(value)
                        # Store original ES format as custom property for later
                        # mapping generation
                        result["x-elasticsearch-format"] = value
                        logger.debug(
                            f"Normalized format '{value}' to '{result['format']}'"
                        )
                    else:
                        result[key] = process_schema_recursive(value)
                return result
            elif isinstance(obj, list):
                return [process_schema_recursive(item) for item in obj]
            else:
                return obj

        return process_schema_recursive(schema)

    def _restore_elasticsearch_formats(
        self, mapping: dict[str, Any], original_schema: dict[str, Any]
    ) -> dict[str, Any]:
        """Restore original Elasticsearch date formats in the generated mapping.

        After jsonschematomappings processes the normalized schema, we need to restore
        the original Elasticsearch-specific date formats in the mapping and convert
        keyword fields to date fields where appropriate.

        Args:
            mapping: Generated Elasticsearch mapping
            original_schema: Original schema with Elasticsearch formats

        Returns:
            mapping: Mapping with restored Elasticsearch date formats

        """

        def collect_date_fields(schema_obj: Any, path: str = "") -> dict[str, str]:
            """Collect all date format fields with their paths."""
            date_fields = {}

            if isinstance(schema_obj, dict):
                # Check if this is a date field (either type "date" or type
                # "string" with date format)
                field_type = schema_obj.get("type")
                field_format = schema_obj.get("format", "")

                is_date_field = field_type == "date" or (
                    field_type == "string" and self._is_date_format(field_format)
                )

                if is_date_field and path:  # Only add if we have a valid path
                    # Convert JSON Schema formats to Elasticsearch formats if needed
                    if field_format in ["date-time", "date", "time"]:
                        # This was a JSON Schema format, convert to ES format
                        json_to_es_formats = {
                            "date-time": "strict_date_optional_time",
                            "date": "strict_date",
                            "time": "strict_time",
                        }
                        es_format = json_to_es_formats.get(field_format, field_format)
                        date_fields[path] = es_format
                        logger.debug(
                            f"Found JSON Schema date field at path '{path}' with type "
                            f"'{field_type}' and format '{field_format}', "
                            f"converted to ES format '{es_format}'"
                        )
                    else:
                        # This was already an ES format or custom format, keep as-is
                        date_fields[path] = field_format
                        logger.debug(
                            f"Found date field at path '{path}' with type "
                            f"'{field_type}' and format '{field_format}'"
                        )

                # Recurse into properties
                if "properties" in schema_obj:
                    for prop_name, prop_schema in schema_obj["properties"].items():
                        prop_path = prop_name  # Use simple property name as path
                        date_fields.update(collect_date_fields(prop_schema, prop_path))

            elif isinstance(schema_obj, list):
                for i, item in enumerate(schema_obj):
                    date_fields.update(collect_date_fields(item, f"{path}[{i}]"))

            return date_fields

        def apply_date_mapping(
            mapping_obj: Any, date_fields: dict[str, str], path: str = ""
        ) -> Any:
            """Apply date field mappings to the generated mapping."""
            if isinstance(mapping_obj, dict):
                result = {}
                for key, value in mapping_obj.items():
                    if isinstance(value, dict):
                        # Check if this field should be a date field
                        if key in date_fields:
                            # Convert to date field with original format
                            original_format = date_fields[key]
                            fallback_format = "strict_date_optional_time||epoch_millis"
                            value = {
                                "type": "date",
                                "format": (
                                    original_format
                                    if original_format
                                    else fallback_format
                                ),
                            }
                            logger.debug(
                                f"Converted field '{key}' to date type with "
                                f"format '{original_format}'"
                            )
                        else:
                            # Recurse into nested structures
                            value = apply_date_mapping(value, date_fields, key)

                    result[key] = value
                return result
            elif isinstance(mapping_obj, list):
                return [
                    apply_date_mapping(item, date_fields, f"{path}[{i}]")
                    for i, item in enumerate(mapping_obj)
                ]
            else:
                return mapping_obj

        # Collect all date fields from the original schema
        date_fields = collect_date_fields(original_schema)

        # Apply the date mappings
        return apply_date_mapping(mapping, date_fields)

    def _is_date_format(self, format_str: str) -> bool:
        """Check if a format string represents a date/time format."""
        date_formats = {
            "date",
            "date-time",
            "time",
            "strict_date_optional_time",
            "epoch_millis",
            "strict_date",
            "date_optional_time",
            "date_time",
            "basic_date",
            "basic_date_time",
            "year",
            "year_month",
            "year_month_day",
        }

        # Handle compound formats like "strict_date_optional_time||epoch_millis"
        if "||" in format_str:
            return any(fmt.strip() in date_formats for fmt in format_str.split("||"))

        return format_str in date_formats

    def generate_from_schema_file(self, schema_path: str | Path) -> dict[str, Any]:
        """Generate mapping from a JSON schema file.

        Args:
            schema_path: Path to JSON schema file

        Returns:
            Elasticsearch mapping dictionary

        """
        schema_path = Path(schema_path)
        if not schema_path.exists():
            raise FileNotFoundError(f"Schema file not found: {schema_path}")

        with open(schema_path, encoding="utf-8") as f:
            schema = json.load(f)

        # Fix cross-platform path issues by flattening all $ref dependencies
        # This creates a self-contained schema that works with fastjsonschema
        schema = self._fix_schema_refs(schema, schema_path)

        return self.generate_from_schema(schema)

    def generate_from_schema(self, schema: dict[str, Any]) -> dict[str, Any]:
        """Generate mapping from a JSON schema dictionary.

        Args:
            schema: JSON schema dictionary

        Returns:
            Elasticsearch mapping dictionary

        """
        if not isinstance(schema, dict):
            raise ValueError("Schema must be a dictionary")

        try:
            # Normalize Elasticsearch-specific date formats before processing
            normalized_schema = self._normalize_elasticsearch_formats(schema)

            # Use JSONSchemaToMappings to generate the mapping
            converter = JSONSchemaToMappings(
                normalized_schema, template=self.base_document_mapping
            )
            raw_mapping = converter.to_mappings()

            # Fix additionalProperties -> dynamic conversion
            raw_mapping = self._fix_additional_properties(raw_mapping, schema)

            # Restore original Elasticsearch date formats in the mapping
            raw_mapping = self._restore_elasticsearch_formats(raw_mapping, schema)

            # Fix the structure to match service expectations
            # The service expects only 'mappings' and 'settings' at the top level
            if "mappings" in raw_mapping:
                # Extract the mappings and move top-level _source/dynamic inside
                mappings_content = raw_mapping["mappings"]

                # Move _source and dynamic from top level into mappings
                if "_source" in raw_mapping:
                    mappings_content["_source"] = raw_mapping["_source"]
                if "dynamic" in raw_mapping:
                    mappings_content["dynamic"] = raw_mapping["dynamic"]

                # Create final structure with only allowed top-level keys
                mapping = {"mappings": mappings_content}

                # Add settings if present
                if "settings" in raw_mapping:
                    mapping["settings"] = raw_mapping["settings"]

                logger.debug(
                    "Restructured mapping to move _source/dynamic inside mappings"
                )
            else:
                # Fallback: wrap the flat structure in a 'mappings' key
                mapping = {"mappings": raw_mapping}
                logger.debug("Wrapped flat structure in 'mappings' key")

            # Count properties for logging
            properties_count = 0
            if "mappings" in mapping and "properties" in mapping["mappings"]:
                properties_count = len(mapping["mappings"]["properties"])
            elif "properties" in mapping:
                properties_count = len(mapping["properties"])

            logger.info(f"Generated mapping with {properties_count} properties")

            mapping = self._attach_defaults_to_mapping(mapping, schema)

            try:
                defaults = self._collect_defaults_from_schema(schema)
                if defaults:
                    mapping.setdefault("mappings", {}).setdefault("_meta", {})[
                        "defaults"
                    ] = defaults
            except Exception as _e:
                # Don't fail mapping generation if defaults harvest stumbles
                logger.debug(f"Skipping _meta.defaults due to: {_e}")

            try:
                field_metadata = self._collect_custom_schema_metadata(schema)
                if field_metadata:
                    mapping.setdefault("mappings", {}).setdefault("_meta", {})[
                        "field_metadata"
                    ] = field_metadata
            except Exception as _e:
                logger.debug(f"Skipping _meta.field_metadata due to: {_e}")

            return mapping

        except Exception as e:
            logger.error(f"Failed to generate mapping from schema: {e}")
            # Instead of fallback, raise an error
            raise RuntimeError(f"Failed to generate mapping from schema: {e}") from e

    def _fix_additional_properties(
        self, mapping: dict[str, Any], original_schema: dict[str, Any]
    ) -> dict[str, Any]:
        """Convert additionalProperties to Elasticsearch dynamic settings."""

        def allows_additional_properties(schema_field: dict) -> bool:
            # additionalProperties may be the boolean `true`, or a schema object
            # (e.g. {"type": "string"}) constraining the type of arbitrary keys.
            # Both forms mean "keys beyond the declared properties are allowed",
            # so both must map to Elasticsearch's `dynamic: true` or a strict
            # mapping will reject any key it hasn't seen before (e.g. a new
            # HTTP header name).
            additional_properties = schema_field.get("additionalProperties")
            return additional_properties is True or isinstance(
                additional_properties, dict
            )

        def process_properties(mapping_props: dict, schema_props: dict, path: str = ""):
            for field_name, field_mapping in mapping_props.items():
                current_path = f"{path}.{field_name}" if path else field_name

                if isinstance(field_mapping, dict) and "properties" in field_mapping:
                    schema_field = schema_props.get(field_name, {})

                    if allows_additional_properties(schema_field):
                        field_mapping["dynamic"] = True
                        logger.debug(
                            f"Added dynamic: true to field '{current_path}' "
                            f"due to additionalProperties"
                        )

                    # Arrays of objects: honor additionalProperties on items.
                    items_schema = schema_field.get("items", {})
                    if (
                        schema_field.get("type") == "array"
                        and isinstance(items_schema, dict)
                        and items_schema.get("type") == "object"
                        and allows_additional_properties(items_schema)
                    ):
                        field_mapping["dynamic"] = True
                        logger.debug(
                            f"Added dynamic: true to array field '{current_path}' "
                            f"due to items.additionalProperties"
                        )

                    # Recursively process nested properties
                    if "properties" in schema_field:
                        process_properties(
                            field_mapping["properties"],
                            schema_field["properties"],
                            current_path,
                        )

        # Process the mapping if it has the expected structure
        if "mappings" in mapping and "properties" in mapping["mappings"]:
            mapping_properties = mapping["mappings"]["properties"]
            schema_properties = original_schema.get("properties", {})
            process_properties(mapping_properties, schema_properties)
        elif "properties" in mapping:
            mapping_properties = mapping["properties"]
            schema_properties = original_schema.get("properties", {})
            process_properties(mapping_properties, schema_properties)

        return mapping

    def _attach_defaults_to_mapping(
        self, mapping: dict[str, Any], schema: dict[str, Any]
    ) -> dict[str, Any]:
        """Copy JSON Schema `default` values onto ES field mappings as meta.default.

        NOTE: Elasticsearch requires field-level `meta` values to be strings. We therefore:
        - Attach ONLY string defaults to field-level meta.default
        - Put all defaults (any JSON type) into mappings._meta.defaults (handled elsewhere)
        """  # noqa
        # Find mapping properties node
        if "mappings" in mapping and "properties" in mapping["mappings"]:
            map_props = mapping["mappings"]["properties"]
        elif "properties" in mapping:
            map_props = mapping["properties"]
        else:
            return mapping  # nothing to do

        schema_props = schema.get("properties", {})
        if not isinstance(map_props, dict) or not isinstance(schema_props, dict):
            return mapping

        def _maybe_attach_string_default(
            s_node: dict[str, Any], m_node: dict[str, Any]
        ):
            if not (isinstance(s_node, dict) and isinstance(m_node, dict)):
                return
            if "default" in s_node:
                val = s_node["default"]
                # ES field-level meta values must be strings
                if isinstance(val, str):
                    m_node.setdefault("meta", {})["default"] = val

        def walk(s_node: dict[str, Any], m_node: dict[str, Any]) -> None:
            if not isinstance(s_node, dict) or not isinstance(m_node, dict):
                return

            # Attach only string defaults at this node
            _maybe_attach_string_default(s_node, m_node)

            # Recurse into object properties
            s_props = s_node.get("properties")
            m_props = m_node.get("properties")
            if isinstance(s_props, dict) and isinstance(m_props, dict):
                for name, s_child in s_props.items():
                    m_child = m_props.get(name)
                    if m_child is None:
                        continue
                    walk(s_child, m_child)

            # Arrays: default belongs to the array field itself
            if s_node.get("type") == "array" and "default" in s_node:
                _maybe_attach_string_default(s_node, m_node)

        walk(schema, {"properties": map_props})
        return mapping

    def _collect_defaults_from_schema(
        self, schema: dict, path: list[str] | None = None, out: dict | None = None
    ):
        """Walk JSON Schema and collect `default` values by dotted path.

        - Attaches defaults where the schema node defines them (object, array, scalar).
        - Uses dotted paths like "config.host" and supports defaults on arrays.
        """
        if path is None:
            path = []
        if out is None:
            out = {}

        if not isinstance(schema, dict):
            return out

        # Record default if present on this node
        if "default" in schema:
            out[".".join(path)] = schema["default"]

        t = schema.get("type")
        props = schema.get("properties")
        if isinstance(props, dict):
            for name, subschema in props.items():
                self._collect_defaults_from_schema(subschema, path + [name], out)

        # Arrays: recurse into items for nested paths, but *default* on the array
        # is already captured above (on this node).
        if t == "array":
            items = schema.get("items")
            if isinstance(items, dict):
                # If you want defaults that live on items themselves to be applied per element, # noqa
                # you’d handle that at write time (not supported by update_by_query hydration). # noqa
                # We still traverse so nested object paths are discoverable if needed.
                self._collect_defaults_from_schema(items, path, out)

        return out

    def _collect_custom_schema_metadata(
        self,
        schema: dict[str, Any],
        path: list[str] | None = None,
        out: dict[str, dict[str, Any]] | None = None,
    ) -> dict[str, dict[str, Any]]:
        """Collect selected custom x-field metadata by dotted field path."""
        if path is None:
            path = []
        if out is None:
            out = {}

        if not isinstance(schema, dict):
            return out

        metadata: dict[str, Any] = {}

        x_discovery = schema.get("x-discovery")
        if isinstance(x_discovery, dict):
            semantic_type = x_discovery.get("semantic_type")
            if isinstance(semantic_type, str) and semantic_type:
                metadata["semantic_type"] = semantic_type

            relationships = x_discovery.get("relationships")
            if isinstance(relationships, dict):
                privacy_level = relationships.get("privacy_level")
                if isinstance(privacy_level, str) and privacy_level:
                    metadata["privacy_level"] = privacy_level

        x_collection = schema.get("x-collection")
        if isinstance(x_collection, dict):
            source = x_collection.get("source")
            if isinstance(source, str) and source:
                metadata["source"] = source

            mappings = x_collection.get("mappings")
            if isinstance(mappings, list) and mappings:
                metadata["mappings"] = mappings

        if metadata and path:
            out[".".join(path)] = metadata

        props = schema.get("properties")
        if isinstance(props, dict):
            for name, subschema in props.items():
                self._collect_custom_schema_metadata(subschema, path + [name], out)

        items = schema.get("items")
        if isinstance(items, dict):
            self._collect_custom_schema_metadata(items, path, out)

        return out


def generate_mapping(
    schema_path: str | Path,
    index_name: str | None = None,
    base_document_mapping: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Generate mapping from schema file.

    Args:
        schema_path: Path to JSON schema file
        index_name: Optional index name for the mapping
        base_document_mapping: Optional base document mapping configuration

    Returns:
        Elasticsearch mapping dictionary

    """
    generator = EsMappingGenerator(
        index_name=index_name, base_document_mapping=base_document_mapping
    )
    return generator.generate_from_schema_file(schema_path)
