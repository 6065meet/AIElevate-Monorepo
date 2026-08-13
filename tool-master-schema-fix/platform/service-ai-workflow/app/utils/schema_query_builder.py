"""Build schema-driven SQL from generated master schema metadata."""

from __future__ import annotations

import importlib
import re
import sys
from collections.abc import Mapping
from functools import lru_cache
from pathlib import Path
from typing import Any

PLACEHOLDER_PATTERN = re.compile(r"\{([A-Za-z_][A-Za-z0-9_]*)\}")


class SchemaQueryBuilderError(ValueError):
    """Raised when master schema query metadata is missing or invalid."""


@lru_cache(maxsize=1)
def load_master_schema_module() -> Any:
    """Load the generated master schema model module."""
    try:
        return importlib.import_module("pydantic_generated_models.master_schema")
    except ModuleNotFoundError:
        library_root = (
            Path(__file__).resolve().parents[3]
            / "library-python-common"
            / "library_ai_pydantic_model_generator"
        )
        library_root_str = str(library_root)
        if library_root_str not in sys.path:
            sys.path.insert(0, library_root_str)

        try:
            return importlib.import_module("pydantic_generated_models.master_schema")
        except ModuleNotFoundError as error:
            raise SchemaQueryBuilderError(
                "Unable to import pydantic_generated_models.master_schema. "
                "Ensure the generated master schema library dependency is available."
            ) from error


class SchemaQueryBuilder:
    """Render SQL queries from generated master schema metadata."""

    def __init__(self, model_module: Any | None = None) -> None:
        """Initialize the builder from the generated master schema module."""
        self.model_module = model_module or load_master_schema_module()
        self.root_metadata = (
            getattr(self.model_module, "SCHEMA_ROOT_METADATA", {}) or {}
        )
        self.field_metadata = (
            getattr(self.model_module, "SCHEMA_FIELD_METADATA", {}) or {}
        )

    def get_query(
        self, schema_path: str, params: Mapping[str, Any] | None = None, **kwargs: Any
    ) -> str:
        """Build a query from field-level schema metadata."""
        metadata = self.field_metadata.get(schema_path)
        if not isinstance(metadata, dict):
            raise SchemaQueryBuilderError(
                f"Missing master schema query metadata for schema_path='{schema_path}'."
            )

        placeholders = self._build_placeholders(params, kwargs)

        query_spec = metadata.get("query")
        if isinstance(query_spec, dict):
            return self._render_query_spec(
                query_spec=query_spec,
                placeholders=placeholders,
                context=f"schema_path='{schema_path}'",
            )

        sql_template = metadata.get("sql")
        if isinstance(sql_template, str):
            return self._render_template(
                template=sql_template,
                placeholders=placeholders,
                context=f"schema_path='{schema_path}'",
            )

        raise SchemaQueryBuilderError(
            f"Missing query definition for schema_path='{schema_path}'."
        )

    def get_named_statement(
        self, statement_id: str, params: Mapping[str, Any] | None = None, **kwargs: Any
    ) -> str:
        """Build a query from root-level named schema metadata."""
        placeholders = self._build_placeholders(params, kwargs)

        query_specs = self.root_metadata.get("query-specs", {})
        if isinstance(query_specs, dict) and statement_id in query_specs:
            query_spec = query_specs[statement_id]
            if not isinstance(query_spec, dict):
                raise SchemaQueryBuilderError(
                    f"Invalid query spec for statement_id='{statement_id}'."
                )

            return self._render_query_spec(
                query_spec=query_spec,
                placeholders=placeholders,
                context=f"statement_id='{statement_id}'",
            )

        # Check in sql-statements (raw templates)
        sql_statements = self.root_metadata.get("sql-statements", {})
        if isinstance(sql_statements, dict) and statement_id in sql_statements:
            statement = sql_statements[statement_id]
            if not isinstance(statement, str):
                raise SchemaQueryBuilderError(
                    f"Invalid SQL statement for statement_id='{statement_id}'."
                )

            return self._render_template(
                template=statement,
                placeholders=placeholders,
                context=f"statement_id='{statement_id}'",
            )

        # Fallback to x-queries (generic container used in some generated versions)
        x_queries = self.root_metadata.get("x-queries", {})
        if isinstance(x_queries, dict) and statement_id in x_queries:
            query = x_queries[statement_id]
            if isinstance(query, dict):
                return self._render_query_spec(
                    query_spec=query,
                    placeholders=placeholders,
                    context=f"statement_id='{statement_id}'",
                )
            elif isinstance(query, str):
                return self._render_template(
                    template=query,
                    placeholders=placeholders,
                    context=f"statement_id='{statement_id}'",
                )

        raise SchemaQueryBuilderError(
            f"Missing master schema named statement for statement_id='{statement_id}'."
        )

    def _build_placeholders(
        self,
        params: Mapping[str, Any] | None,
        kwargs: Mapping[str, Any],
    ) -> dict[str, str]:
        """Normalize caller params for placeholder substitution."""
        combined: dict[str, Any] = {}
        if params:
            combined.update(params)
        combined.update(kwargs)

        placeholders: dict[str, str] = {}
        for key, value in combined.items():
            if value is None:
                continue

            rendered = str(value)
            placeholders[key] = rendered
            placeholders[key.upper()] = rendered

        return placeholders

    def _render_query_spec(
        self,
        query_spec: Mapping[str, Any],
        placeholders: Mapping[str, str],
        context: str,
    ) -> str:
        """Render a structured query definition into SQL."""
        select_clause = query_spec.get("select")
        from_clause = query_spec.get("from")

        if not select_clause or not isinstance(from_clause, str):
            raise SchemaQueryBuilderError(
                f"Invalid structured query metadata for {context}."
            )

        sql_parts = [
            "SELECT "
            + self._render_select_clause(select_clause, placeholders, context),
            "FROM " + self._render_template(from_clause, placeholders, context),
        ]

        joins = query_spec.get("joins")
        if isinstance(joins, list):
            for join_clause in joins:
                if isinstance(join_clause, str) and join_clause:
                    sql_parts.append(
                        self._render_template(join_clause, placeholders, context)
                    )

        where_clauses = query_spec.get("where")
        if isinstance(where_clauses, list) and where_clauses:
            rendered_where = [
                self._render_template(clause, placeholders, context)
                for clause in where_clauses
                if isinstance(clause, str) and clause
            ]
            if rendered_where:
                sql_parts.append("WHERE " + " AND ".join(rendered_where))

        group_by = self._render_sql_list(
            query_spec.get("group_by"),
            placeholders,
            context,
        )
        if group_by:
            sql_parts.append("GROUP BY " + ", ".join(group_by))

        having = self._render_sql_list(
            query_spec.get("having"),
            placeholders,
            context,
        )
        if having:
            sql_parts.append("HAVING " + " AND ".join(having))

        order_by = self._render_sql_list(
            query_spec.get("order_by"),
            placeholders,
            context,
        )
        if order_by:
            sql_parts.append("ORDER BY " + ", ".join(order_by))

        return "\n".join(sql_parts)

    def _render_select_clause(
        self,
        select_clause: Any,
        placeholders: Mapping[str, str],
        context: str,
    ) -> str:
        """Render the SELECT portion of a structured query."""
        if isinstance(select_clause, str):
            return self._render_template(select_clause, placeholders, context)

        if isinstance(select_clause, list) and select_clause:
            rendered_columns = [
                self._render_template(column, placeholders, context)
                for column in select_clause
                if isinstance(column, str) and column
            ]
            if rendered_columns:
                return ",\n    ".join(rendered_columns)

        raise SchemaQueryBuilderError(f"Invalid SELECT clause for {context}.")

    def _render_sql_list(
        self,
        values: Any,
        placeholders: Mapping[str, str],
        context: str,
    ) -> list[str]:
        """Render a list of SQL fragments."""
        if not isinstance(values, list):
            return []

        return [
            self._render_template(value, placeholders, context)
            for value in values
            if isinstance(value, str) and value
        ]

    def _render_template(
        self,
        template: str,
        placeholders: Mapping[str, str],
        context: str,
    ) -> str:
        """Replace identifier placeholders without touching literal JSON braces."""
        missing: set[str] = set()

        def replace(match: re.Match[str]) -> str:
            placeholder_name = match.group(1)
            value = placeholders.get(placeholder_name)
            if value is None:
                missing.add(placeholder_name)
                return match.group(0)
            return value

        rendered = PLACEHOLDER_PATTERN.sub(replace, template)
        if missing:
            missing_args = ", ".join(sorted(missing))
            raise SchemaQueryBuilderError(
                f"Missing query parameters [{missing_args}] for {context}."
            )

        return rendered
