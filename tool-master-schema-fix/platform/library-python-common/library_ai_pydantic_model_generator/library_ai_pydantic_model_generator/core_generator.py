"""Generator module for creating Pydantic models from JSON schemas."""

import json
from pathlib import Path

import structlog
from datamodel_code_generator import (
    DataModelType,
    InputFileType,
    PythonVersion,
    generate,
)
from library_ai_logging import setup_logging

# Ensure logging is configured
setup_logging("pydantic-model-generator")
log = structlog.get_logger()


class PydanticModelGenerator:
    """Generator for creating Pydantic v2 models from JSON schemas."""

    def __init__(self) -> None:
        """Initialize the generator."""
        self.log = log.bind(service="pydantic-model-generator")

    def generate_from_schema(
        self,
        schema_path: str | Path,
        output_path: str | Path,
        class_name: str | None = None,
    ) -> None:
        """Generate Pydantic models from a JSON schema file.

        Args:
            schema_path: Path to the JSON schema file
            output_path: Path where the generated Python file will be saved
            class_name: Optional class name for the root model

        """
        schema_path = Path(schema_path)
        output_path = Path(output_path)

        self.log.info(
            "Generating Pydantic models",
            schema_path=str(schema_path),
            output_path=str(output_path),
            class_name=class_name,
        )

        if not schema_path.exists():
            raise FileNotFoundError(f"Schema file not found: {schema_path}")

        # Create output directory if it doesn't exist
        output_path.parent.mkdir(parents=True, exist_ok=True)

        try:
            # Generate the models using datamodel-code-generator
            generate(
                input_=schema_path,
                output=output_path,
                input_file_type=InputFileType.JsonSchema,
                output_model_type=DataModelType.PydanticV2BaseModel,
                target_python_version=PythonVersion.PY_311,  # Use Python 3.11+
                class_name=class_name,
                use_title_as_name=True,
                use_schema_description=True,
                use_field_description=True,
                field_constraints=True,
                validation=True,
                use_annotated=True,
                snake_case_field=True,
                strip_default_none=True,
                use_union_operator=True,  # Use X | Y instead of Union[X, Y]
                use_generic_container_types=True,  # Use list instead of List
                disable_timestamp=True,  # Don't add timestamp comments
                wrap_string_literal=True,  # Better string handling
            )

            self.log.info(
                "Successfully generated Pydantic models", output_path=str(output_path)
            )

            # Add custom header comment to the generated file
            self._add_header_comment(output_path, schema_path)

            # Convert PostgreSQL enum fields from Enum to Literal
            self._convert_postgresql_enums_to_literal(output_path, schema_path)

            # Add from_attributes=True to model_config for ORM compatibility
            self._add_from_attributes_config(output_path)

            # If class_name is specified, rename the main class to match
            if class_name:
                self._rename_main_class_if_needed(output_path, class_name)

            # Preserve selected custom schema metadata as module-level constants
            self._append_custom_schema_metadata(output_path, schema_path)

        except Exception as e:
            self.log.error(
                "Failed to generate Pydantic models",
                error=str(e),
                schema_path=str(schema_path),
            )
            raise

    def generate_from_multiple_schemas(
        self,
        schema_dir: str | Path,
        output_dir: str | Path,
        pattern: str = "*.json",
    ) -> None:
        """Generate Pydantic models from multiple JSON schema files.

        Args:
            schema_dir: Directory containing JSON schema files
            output_dir: Directory where generated Python files will be saved
            pattern: File pattern to match (default: "*.json")

        """
        schema_dir = Path(schema_dir)
        output_dir = Path(output_dir)

        self.log.info(
            "Generating models from multiple schemas",
            schema_dir=str(schema_dir),
            output_dir=str(output_dir),
            pattern=pattern,
        )

        if not schema_dir.exists():
            raise FileNotFoundError(f"Schema directory not found: {schema_dir}")

        # Create output directory if it doesn't exist
        output_dir.mkdir(parents=True, exist_ok=True)

        schema_files = list(schema_dir.glob(pattern))
        if not schema_files:
            self.log.warning(
                "No schema files found", schema_dir=str(schema_dir), pattern=pattern
            )
            return

        for schema_file in schema_files:
            output_file = output_dir / f"{schema_file.stem}.py"
            self.generate_from_schema(schema_file, output_file)

        self.log.info(
            "Completed generating models from multiple schemas",
            files_processed=len(schema_files),
        )

    def _extract_custom_schema_metadata(
        self, schema: dict
    ) -> tuple[dict[str, object], dict[str, dict[str, object]]]:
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

    def _append_custom_schema_metadata(
        self, output_path: Path, schema_path: Path
    ) -> None:
        """Append selected custom schema metadata as module-level constants."""
        try:
            import pprint
            import re

            with open(schema_path, encoding="utf-8") as f:
                schema = json.load(f)

            root_metadata, field_metadata = self._extract_custom_schema_metadata(schema)
            if not root_metadata and not field_metadata:
                return

            content = output_path.read_text(encoding="utf-8")
            content = re.sub(
                r"\n# BEGIN CUSTOM SCHEMA METADATA\n.*?# END CUSTOM SCHEMA METADATA\n?",
                "\n",
                content,
                flags=re.DOTALL,
            ).rstrip()

            metadata_block = [
                "",
                "# BEGIN CUSTOM SCHEMA METADATA",
                "SCHEMA_ROOT_METADATA = "
                + pprint.pformat(root_metadata, sort_dicts=False),
                "SCHEMA_FIELD_METADATA = "
                + pprint.pformat(field_metadata, sort_dicts=False),
                "# END CUSTOM SCHEMA METADATA",
                "",
            ]

            output_path.write_text(
                content + "\n" + "\n".join(metadata_block), encoding="utf-8"
            )

            self.log.debug(
                "Appended custom schema metadata to generated file",
                output_path=str(output_path),
            )
        except Exception as e:
            self.log.warning(
                "Failed to append custom schema metadata",
                error=str(e),
                output_path=str(output_path),
            )

    def _add_header_comment(self, output_path: Path, schema_path: Path) -> None:
        """Add a custom header comment to the generated file.

        Args:
            output_path: Path to the generated Python file
            schema_path: Path to the source schema file

        """
        try:
            # Read the current content
            content = output_path.read_text(encoding="utf-8")

            # Create the custom header comment
            schema_name = schema_path.name
            header_comment = f'''"""
Auto-generated by library_ai_pydantic_model_generator. Do not edit manually.

Generated from schema: {schema_name}
Generator: Ailevate Pydantic Model Generator
"""

'''

            # Find the datamodel-codegen comment and replace it with our enhanced
            # version
            lines = content.split("\n")

            # Skip and remove the datamodel-codegen comment lines at the top
            start_index = 0
            for i, line in enumerate(lines):
                if line.strip().startswith("#"):
                    start_index = i + 1
                    continue
                else:
                    break

            # Remove the datamodel-codegen comments and insert our header
            remaining_lines = lines[start_index:]

            # Create the new content with our header
            new_lines = [header_comment.strip()] + remaining_lines
            updated_content = "\n".join(new_lines)

            # Write the updated content back
            output_path.write_text(updated_content, encoding="utf-8")

            self.log.debug(
                "Added header comment to generated file",
                output_path=str(output_path),
            )

        except Exception as e:
            self.log.warning(
                "Failed to add header comment",
                error=str(e),
                output_path=str(output_path),
            )

    def _add_from_attributes_config(self, output_path: Path) -> None:
        """Add from_attributes=True to model_config for ORM compatibility.

        Args:
            output_path: Path to the generated Python file

        """
        try:
            import re

            # Read the generated file
            content = output_path.read_text(encoding="utf-8")

            # Find model_config = ConfigDict(...) and ensure exactly one
            # from_attributes=True entry (idempotent across repeated runs).
            config_pattern = r"model_config = ConfigDict\((.*?)\n\s*\)"

            def normalize_config(match: re.Match[str]) -> str:
                body = match.group(1)
                lines = body.splitlines()
                normalized_lines: list[str] = []
                has_from_attributes = False

                for line in lines:
                    if "from_attributes=" in line:
                        if has_from_attributes:
                            continue
                        has_from_attributes = True
                        normalized_lines.append("        from_attributes=True,")
                        continue
                    normalized_lines.append(line)

                if not has_from_attributes:
                    insert_index = len(normalized_lines)
                    for i, line in enumerate(normalized_lines):
                        if "extra='forbid'" in line:
                            insert_index = i + 1
                            break
                    normalized_lines.insert(
                        insert_index, "        from_attributes=True,"
                    )

                normalized_body = "\n".join(normalized_lines)
                return f"model_config = ConfigDict({normalized_body}\n    )"

            content = re.sub(
                config_pattern, normalize_config, content, count=1, flags=re.DOTALL
            )

            # Write the updated content back
            output_path.write_text(content, encoding="utf-8")

            self.log.debug(
                "Added from_attributes=True to model_config",
                output_path=str(output_path),
            )

        except Exception as e:
            self.log.warning(
                "Failed to add from_attributes to model_config",
                error=str(e),
                output_path=str(output_path),
            )

    def _convert_postgresql_enums_to_literal(
        self, output_path: Path, schema_path: Path
    ) -> None:
        """Convert Enum fields to Literal for PostgreSQL enum types.

        Args:
            output_path: Path to the generated Python file
            schema_path: Path to the source schema file

        """
        try:
            import json
            import re

            # Read the schema to find fields with x-postgresql-enum-type
            with open(schema_path, encoding="utf-8") as f:
                schema = json.load(f)

            properties = schema.get("properties", {})
            postgresql_enum_fields = {}

            for prop_name, prop_def in properties.items():
                if "x-postgresql-enum-type" in prop_def and "enum" in prop_def:
                    postgresql_enum_fields[prop_name] = prop_def["enum"]

            if not postgresql_enum_fields:
                return  # No PostgreSQL enum fields to convert

            # Read the generated file
            content = output_path.read_text(encoding="utf-8")

            # Track if we need to add Literal import
            needs_literal_import = False

            # For each PostgreSQL enum field, convert from Enum to Literal
            for field_name, enum_values in postgresql_enum_fields.items():
                # Find the Enum class definition (e.g., "class Name(Enum):")
                # The enum class name is typically PascalCase of field name
                enum_class_name = "".join(
                    word.capitalize() for word in field_name.split("_")
                )

                # Pattern to match the Enum class definition and remove it
                enum_class_pattern = (
                    rf"class {enum_class_name}\(Enum\):.*?(?=\n\nclass |\Z)"
                )
                content = re.sub(enum_class_pattern, "", content, flags=re.DOTALL)

                # Pattern to match field definition with Enum type (e.g., "name: Name")
                # Replace with Literal type
                literal_values = ", ".join([f"'{v}'" for v in enum_values])
                field_pattern = rf"(\s+{field_name}:\s+){enum_class_name}(\s)"
                content = re.sub(
                    field_pattern,
                    rf"\1Literal[{literal_values}]\2",
                    content,
                )
                needs_literal_import = True

            # Add Literal import if needed
            if needs_literal_import and "from typing import" in content:
                # Add Literal to existing typing import
                content = re.sub(
                    r"from typing import (.*?)(\n)",
                    lambda m: (
                        f"from typing import Literal, {m.group(1)}{m.group(2)}"
                        if "Literal" not in m.group(1)
                        else m.group(0)
                    ),
                    content,
                )

            # Remove "from enum import Enum" if it exists and no other Enums are used
            if not re.search(r":\s*\w+\s*=\s*Enum", content):
                content = re.sub(r"from enum import Enum\n", "", content)

            # Clean up extra blank lines
            content = re.sub(r"\n{3,}", "\n\n", content)

            # Write the updated content back
            output_path.write_text(content, encoding="utf-8")

            self.log.debug(
                "Converted PostgreSQL enum fields to Literal",
                output_path=str(output_path),
                fields_converted=list(postgresql_enum_fields.keys()),
            )

        except Exception as e:
            self.log.warning(
                "Failed to convert PostgreSQL enums to Literal",
                error=str(e),
                output_path=str(output_path),
            )

    def _rename_main_class_if_needed(
        self, output_path: Path, desired_class_name: str
    ) -> None:
        """Rename the main class in the generated file if it differs from desired name.

        Args:
            output_path: Path to the generated Python file
            desired_class_name: The desired name for the main class

        """
        try:
            # Read the generated file
            content = output_path.read_text(encoding="utf-8")

            # Find the main class (typically the last class defined in the file)
            import re

            class_pattern = r"^class\s+(\w+)\s*\([^)]*\):"
            class_matches = re.findall(class_pattern, content, re.MULTILINE)

            if not class_matches:
                self.log.warning(
                    "No class found in generated file", output_path=str(output_path)
                )
                return

            # Get the last (main) class name
            main_class_name = class_matches[-1]

            if main_class_name == desired_class_name:
                self.log.debug(
                    "Class name already matches desired name",
                    class_name=main_class_name,
                )
                return

            # Replace the class name throughout the file
            # Replace class definition
            content = re.sub(
                rf"^class\s+{re.escape(main_class_name)}\s*\(",
                f"class {desired_class_name}(",
                content,
                flags=re.MULTILINE,
            )

            # Replace any references to the class in the same file
            content = re.sub(
                rf"\b{re.escape(main_class_name)}\b", desired_class_name, content
            )

            # Write the updated content back
            output_path.write_text(content, encoding="utf-8")

            self.log.info(
                "Renamed main class",
                from_name=main_class_name,
                to_name=desired_class_name,
                output_path=str(output_path),
            )

        except Exception as e:
            self.log.error(
                "Failed to rename main class",
                error=str(e),
                output_path=str(output_path),
                desired_class_name=desired_class_name,
            )
