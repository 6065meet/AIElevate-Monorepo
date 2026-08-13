"""Source-aware retrieval helpers backed by ES mapping definitions."""

from __future__ import annotations

import inspect
from collections.abc import Mapping
from typing import Any, Protocol

from library_ai_data_client.data_service_client import DataServiceClient

from app.runtime.athena_client_runtime import get_athena_client_bundle
from app.utils.athena_client_factory import AthenaClientBundle, AthenaClientFactory
from app.utils.schema_query_builder import SchemaQueryBuilder, SchemaQueryBuilderError
from app.utils.source_connection_resolver import SourceConnectionResolver
from app.utils.source_lookup_cache import (
    SourceLookupCache,
    build_source_lookup_cache_key,
)
from app.utils.source_mapping_definitions import (
    EhrLookupDefinition,
    SourceLookupMethod,
    SourceLookupPlan,
    SourceLookupPlanStep,
    SourceMappingDefinitionLoader,
)


class SourceAwareRetrievalError(RuntimeError):
    """Raised when source-aware retrieval cannot execute an operation."""


class SourceAdapter(Protocol):
    """Protocol implemented by source-specific retrieval adapters."""

    async def fetch(
        self,
        *,
        lookup_method: SourceLookupMethod,
        connection_id: str | None,
        schema_path: str,
        timeout_ms: int | None,
        params: Mapping[str, Any],
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Fetch raw source data for a lookup method."""


class SqlSourceAdapter:
    """SQL source adapter that preserves current DataService execute_sql behavior."""

    def __init__(
        self,
        data_client: DataServiceClient | None = None,
        query_builder: SchemaQueryBuilder | None = None,
    ) -> None:
        """Initialize the SQL adapter."""
        self.data_client = data_client or DataServiceClient()
        self.query_builder = query_builder or SchemaQueryBuilder()

    async def fetch(
        self,
        *,
        lookup_method: SourceLookupMethod,
        connection_id: str | None,
        schema_path: str,
        timeout_ms: int | None,
        params: Mapping[str, Any],
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Render and execute SQL from operation config."""
        if not connection_id:
            raise SourceAwareRetrievalError(
                f"SQL operation '{schema_path}' requires a connection_id."
            )

        request = lookup_method.request
        if request.sql:
            placeholders = self.query_builder._build_placeholders(params, {})
            sql = self.query_builder._render_template(
                template=request.sql,
                placeholders=placeholders,
                context=f"schema_path='{schema_path}'",
            )
        elif request.schema_path:
            sql = self.query_builder.get_query(request.schema_path, params=params)
        else:
            raise SourceAwareRetrievalError(
                f"SQL operation '{schema_path}' must define schema_path or sql."
            )

        execute_kwargs: dict[str, Any] = {
            "connection_id": connection_id,
            "sql": sql,
        }
        if timeout_ms is not None:
            execute_kwargs["timeout_ms"] = timeout_ms

        return await self.data_client.execute_sql(**execute_kwargs)


class StaticSourceAdapter:
    """Static adapter used for intentionally empty or constant lookup results."""

    async def fetch(
        self,
        *,
        lookup_method: SourceLookupMethod,
        connection_id: str | None,
        schema_path: str,
        timeout_ms: int | None,
        params: Mapping[str, Any],
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Return configured static rows without touching an external source."""
        rows = _render_templates(lookup_method.request.body, params)
        if rows is None:
            rows = []
        if isinstance(rows, dict):
            rows = [rows]
        if not isinstance(rows, list):
            raise SourceAwareRetrievalError(
                f"Static operation '{schema_path}' must define a list or object body."
            )
        return {"rows": [row for row in rows if isinstance(row, dict)]}


class AthenaSourceAdapter:
    """Source adapter that dispatches Athena lookups to shared API clients."""

    def __init__(
        self,
        client_factory: AthenaClientFactory | None = None,
    ) -> None:
        """Initialize the adapter."""
        self.client_factory = client_factory

    async def fetch(
        self,
        *,
        lookup_method: SourceLookupMethod,
        connection_id: str | None,
        schema_path: str,
        timeout_ms: int | None,
        params: Mapping[str, Any],
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Dispatch a configured Athena lookup to the shared Athena client."""
        if not connection_id:
            raise SourceAwareRetrievalError(
                f"Athena operation '{schema_path}' requires a connection_id."
            )
        if not lookup_method.active:
            raise SourceAwareRetrievalError(
                f"Athena lookup method for '{schema_path}' is not active."
            )

        request = lookup_method.request
        client_method = request.client_method
        if not client_method:
            raise SourceAwareRetrievalError(
                "Athena lookup method requires client_method."
            )

        args = _render_templates(request.args, params)
        kwargs = _render_templates(request.kwargs, params)
        cache_key = build_source_lookup_cache_key(
            source_type=lookup_method.source_type,
            connection_id=connection_id,
            client_method=client_method,
            args=args,
            kwargs=kwargs,
        )

        async def load_payload() -> Any:
            bundle, should_close = await self._get_bundle(connection_id)
            try:
                render_context = {**params, **bundle.context}
                rendered_args = _render_templates(request.args, render_context)
                rendered_kwargs = _render_templates(request.kwargs, render_context)
                return await self._dispatch(
                    lookup_method=lookup_method,
                    bundle=bundle,
                    client_method=client_method,
                    args=rendered_args,
                    kwargs=rendered_kwargs,
                )
            finally:
                if should_close:
                    await bundle.close()

        payload = (
            await source_cache.get_or_create(cache_key, load_payload)
            if source_cache is not None
            else await load_payload()
        )
        return self._normalize_result(
            lookup_method=lookup_method,
            payload=payload,
            params=params,
        )

    async def _get_bundle(self, connection_id: str) -> tuple[AthenaClientBundle, bool]:
        if self.client_factory is not None:
            return await self.client_factory.create(connection_id), True
        return await get_athena_client_bundle(connection_id), False

    async def _dispatch(
        self,
        *,
        lookup_method: SourceLookupMethod,
        bundle: AthenaClientBundle,
        client_method: str,
        args: Mapping[str, Any],
        kwargs: Mapping[str, Any],
    ) -> Any:
        if lookup_method.source_type == "athena_fhir":
            return await self._dispatch_fhir(bundle.fhir_client, client_method, args)

        method = getattr(bundle.api_client, client_method, None)
        if method is None:
            raise SourceAwareRetrievalError(
                f"AthenaApiClient has no method '{client_method}'."
            )
        result = method(**args, **kwargs)
        if inspect.isasyncgen(result):
            items = []
            async for item in result:
                items.append(item)
            return {"items": items}
        if inspect.isawaitable(result):
            return await result
        return result

    async def _dispatch_fhir(
        self,
        fhir_client: Any,
        client_method: str,
        args: Mapping[str, Any],
    ) -> Any:
        if client_method == "search":
            resource_type = args.get("resource_type")
            params = args.get("params")
            return await fhir_client.search(resource_type, params=params)
        if client_method == "iter_search":
            resource_type = args.get("resource_type")
            params = args.get("params")
            bundles = []
            async for bundle in fhir_client.iter_search(resource_type, params=params):
                bundles.append(bundle)
            return {"bundles": bundles}

        method = getattr(fhir_client, client_method, None)
        if method is None:
            raise SourceAwareRetrievalError(
                f"AthenaFHIRClient has no method '{client_method}'."
            )
        return await method(**args)

    def _normalize_result(
        self,
        *,
        lookup_method: SourceLookupMethod,
        payload: Any,
        params: Mapping[str, Any],
    ) -> dict[str, Any]:
        plain = _to_plain_data(payload)
        if isinstance(plain, dict) and "items" in plain and "rows" not in plain:
            plain["rows"] = plain["items"]

        rows_value = _json_path(plain, lookup_method.response.rows_path)
        if lookup_method.response.shape == "object":
            rows = [rows_value] if isinstance(rows_value, dict) else []
        elif isinstance(rows_value, list):
            rows = rows_value
        elif isinstance(rows_value, dict):
            rows = [rows_value]
        else:
            rows = []

        if lookup_method.request.post_filter:
            rows = _filter_rows(rows, lookup_method.request.post_filter, params=params)

        if lookup_method.extract:
            rows = [_extract_row(row, lookup_method.extract) for row in rows]
        return {"rows": rows, "raw": plain}


class UnsupportedSourceAdapter:
    """Placeholder adapter for source types not implemented in phase 1."""

    def __init__(self, source_type: str) -> None:
        """Initialize the unsupported adapter placeholder."""
        self.source_type = source_type

    async def fetch(
        self,
        *,
        lookup_method: SourceLookupMethod,
        connection_id: str | None,
        schema_path: str,
        timeout_ms: int | None,
        params: Mapping[str, Any],
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Raise for source types that have no phase-1 implementation."""
        raise SourceAwareRetrievalError(
            f"Source type '{self.source_type}' is not implemented for "
            f"operation '{schema_path}'."
        )


class SourceAdapterRegistry:
    """Registry for source-specific adapters."""

    def __init__(
        self,
        *,
        sql_adapter: SqlSourceAdapter | None = None,
        athena_adapter: AthenaSourceAdapter | None = None,
        static_adapter: StaticSourceAdapter | None = None,
    ) -> None:
        """Initialize the registry with phase-1 adapters."""
        self._adapters: dict[str, SourceAdapter] = {
            "sql": sql_adapter or SqlSourceAdapter(),
            "athena_api": athena_adapter or AthenaSourceAdapter(),
            "athena_fhir": athena_adapter or AthenaSourceAdapter(),
            "static": static_adapter or StaticSourceAdapter(),
        }

    def get(self, source_type: str) -> SourceAdapter:
        """Return an adapter for a source type."""
        return self._adapters.get(source_type, UnsupportedSourceAdapter(source_type))


class SourceAwareRetrieverNode:
    """Base helper for source-mapping-driven retrieval."""

    schema_path: str | None = None

    def __init__(
        self,
        data_client: DataServiceClient | None = None,
        query_builder: SchemaQueryBuilder | None = None,
        mapping_loader: SourceMappingDefinitionLoader | None = None,
        connection_resolver: SourceConnectionResolver | None = None,
        adapter_registry: SourceAdapterRegistry | None = None,
    ) -> None:
        """Initialize the retriever and source mapping dependencies."""
        self.data_client = data_client or DataServiceClient()
        self.query_builder = query_builder or SchemaQueryBuilder()
        self.mapping_loader = mapping_loader or SourceMappingDefinitionLoader(
            data_client=self.data_client
        )
        self.connection_resolver = connection_resolver or SourceConnectionResolver(
            data_client=self.data_client
        )
        self.adapter_registry = adapter_registry or SourceAdapterRegistry(
            sql_adapter=SqlSourceAdapter(
                data_client=self.data_client,
                query_builder=self.query_builder,
            )
        )

    async def query_from_source(
        self,
        *,
        connection_id: str | None = None,
        org_id: str | None = None,
        schema_path: str | None = None,
        timeout_ms: int | None = None,
        source_cache: SourceLookupCache | None = None,
        **params: Any,
    ) -> list[dict[str, Any]]:
        """Execute a source-mapped lookup method and return rows."""
        result = await self.execute_source_query(
            connection_id=connection_id,
            org_id=org_id,
            schema_path=schema_path,
            timeout_ms=timeout_ms,
            source_cache=source_cache,
            **params,
        )
        return self._extract_rows(result)

    async def execute_source_query(
        self,
        *,
        connection_id: str | None = None,
        org_id: str | None = None,
        schema_path: str | None = None,
        timeout_ms: int | None = None,
        source_cache: SourceLookupCache | None = None,
        **params: Any,
    ) -> dict[str, Any]:
        """Execute a source-mapped lookup method and return raw adapter results."""
        resolved_path = schema_path or self.schema_path
        if not resolved_path:
            raise SchemaQueryBuilderError(
                f"{self.__class__.__name__} is missing schema_path."
            )

        if not org_id or not self._profile_loading_supported():
            return await self._execute_legacy_schema_query(
                connection_id=connection_id,
                schema_path=resolved_path,
                timeout_ms=timeout_ms,
                params=params,
            )

        connection_resolver = self._connection_resolver()
        ehr_vendor_id: str | None = None
        try:
            ehr_vendor_id = await connection_resolver.get_ehr_vendor_id(org_id)
            mapping = await self._mapping_loader().get_org_field_mapping(
                org_id=org_id,
                ehr_vendor_id=ehr_vendor_id,
            )
            mapping_entry = mapping.field_mappings.get(resolved_path)
            if mapping_entry is None:
                raise SourceAwareRetrievalError(
                    f"Org field mapping for '{mapping.ehr_vendor_id}' has no "
                    f"mapping for schema_path '{resolved_path}'."
                )
            lookup_definition = await self._mapping_loader().get_ehr_lookup_definition(
                mapping.ehr_vendor_id
            )
        except Exception:
            if not connection_id or (
                ehr_vendor_id is not None and ehr_vendor_id != "nextgen"
            ):
                raise
            return await self._execute_legacy_schema_query(
                connection_id=connection_id,
                schema_path=resolved_path,
                timeout_ms=timeout_ms,
                params=params,
            )

        if mapping_entry.lookup_plan:
            return await self._execute_lookup_plan(
                lookup_definition=lookup_definition,
                lookup_plan_id=mapping_entry.lookup_plan,
                org_id=org_id,
                explicit_connection_id=connection_id,
                schema_path=resolved_path,
                timeout_ms=timeout_ms,
                params=params,
                source_cache=source_cache,
            )

        lookup_method = self._get_lookup_method(
            lookup_definition,
            mapping_entry.lookup_method or "",
        )
        return await self._execute_lookup_method(
            lookup_definition=lookup_definition,
            lookup_method=lookup_method,
            org_id=org_id,
            explicit_connection_id=connection_id,
            schema_path=resolved_path,
            timeout_ms=timeout_ms,
            params=params,
            source_cache=source_cache,
        )

    async def _execute_lookup_method(
        self,
        *,
        lookup_definition: EhrLookupDefinition,
        lookup_method: SourceLookupMethod,
        org_id: str,
        explicit_connection_id: str | None,
        schema_path: str,
        timeout_ms: int | None,
        params: Mapping[str, Any],
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        if not lookup_method.active:
            raise SourceAwareRetrievalError(
                f"Lookup method for '{schema_path}' is not active."
            )
        resolver = self._connection_resolver()
        resolved_connection_id = await resolver.resolve_connection_id(
            org_id=org_id,
            lookup_definition=lookup_definition,
            role_name=lookup_method.connection_role,
            explicit_connection_id=explicit_connection_id,
        )
        adapter = self._adapter_registry().get(lookup_method.source_type)
        return await adapter.fetch(
            lookup_method=lookup_method,
            connection_id=resolved_connection_id,
            schema_path=schema_path,
            timeout_ms=timeout_ms,
            params=params,
            source_cache=source_cache,
        )

    async def _execute_lookup_plan(
        self,
        *,
        lookup_definition: EhrLookupDefinition,
        lookup_plan_id: str,
        org_id: str,
        explicit_connection_id: str | None,
        schema_path: str,
        timeout_ms: int | None,
        params: Mapping[str, Any],
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        lookup_plan = self._get_lookup_plan(lookup_definition, lookup_plan_id)
        if not lookup_plan.active:
            raise SourceAwareRetrievalError(
                f"Lookup plan '{lookup_plan_id}' for '{schema_path}' is not active."
            )

        steps: dict[str, Any] = {}
        inputs = dict(params)
        for step in lookup_plan.steps:
            try:
                result = await self._execute_lookup_plan_step(
                    lookup_definition=lookup_definition,
                    lookup_plan=lookup_plan,
                    step=step,
                    org_id=org_id,
                    explicit_connection_id=explicit_connection_id,
                    schema_path=schema_path,
                    timeout_ms=timeout_ms,
                    inputs=inputs,
                    steps=steps,
                    source_cache=source_cache,
                )
            except Exception:
                if not step.optional:
                    raise
                result = {"rows": []}
            steps[step.id] = result

        return self._merge_lookup_plan_result(lookup_plan, steps)

    async def _execute_lookup_plan_step(
        self,
        *,
        lookup_definition: EhrLookupDefinition,
        lookup_plan: SourceLookupPlan,
        step: SourceLookupPlanStep,
        org_id: str,
        explicit_connection_id: str | None,
        schema_path: str,
        timeout_ms: int | None,
        inputs: Mapping[str, Any],
        steps: Mapping[str, Any],
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        lookup_method = self._get_lookup_method(lookup_definition, step.lookup_method)
        step_params = {
            **inputs,
            **_resolve_step_inputs(step.inputs, inputs=inputs, steps=steps),
        }

        items = _evaluate_expression(step.for_each, inputs=inputs, steps=steps)
        if step.for_each and not isinstance(items, list):
            items = [] if items is None else [items]

        if not step.for_each:
            result = await self._execute_lookup_method(
                lookup_definition=lookup_definition,
                lookup_method=lookup_method,
                org_id=org_id,
                explicit_connection_id=explicit_connection_id,
                schema_path=lookup_plan.schema_path or schema_path,
                timeout_ms=timeout_ms,
                params=step_params,
                source_cache=source_cache,
            )
            return _apply_step_outputs(result, step.outputs)

        rows: list[dict[str, Any]] = []
        for item in items:
            item_params = {
                **step_params,
                **_infer_for_each_param(lookup_method, step_params, item),
                "item": item,
            }
            result = await self._execute_lookup_method(
                lookup_definition=lookup_definition,
                lookup_method=lookup_method,
                org_id=org_id,
                explicit_connection_id=explicit_connection_id,
                schema_path=lookup_plan.schema_path or schema_path,
                timeout_ms=timeout_ms,
                params=item_params,
                source_cache=source_cache,
            )
            rows.extend(result.get("rows", []))
        return {"rows": rows}

    async def _execute_legacy_schema_query(
        self,
        *,
        connection_id: str | None,
        schema_path: str,
        timeout_ms: int | None,
        params: Mapping[str, Any],
    ) -> dict[str, Any]:
        """Preserve direct call compatibility when no org context is available."""
        if not connection_id:
            raise SourceAwareRetrievalError(
                f"Operation '{schema_path}' requires org_id or connection_id."
            )
        lookup_method = SourceLookupMethod.model_validate(
            {
                "source_type": "sql",
                "connection_role": "primary_sql",
                "request": {"schema_path": schema_path},
                "response": {"rows_path": "$.rows", "shape": "rows"},
            }
        )
        adapter = self._adapter_registry().get("sql")
        return await adapter.fetch(
            lookup_method=lookup_method,
            connection_id=connection_id,
            schema_path=schema_path,
            timeout_ms=timeout_ms,
            params=params,
        )

    @staticmethod
    def _get_lookup_method(
        lookup_definition: EhrLookupDefinition,
        lookup_method_id: str,
    ) -> SourceLookupMethod:
        lookup_method = lookup_definition.lookup_methods.get(lookup_method_id)
        if lookup_method is None:
            raise SourceAwareRetrievalError(
                f"EHR lookup definition for '{lookup_definition.ehr_vendor_id}' "
                f"has no lookup_method '{lookup_method_id}'."
            )
        return lookup_method

    @staticmethod
    def _get_lookup_plan(
        lookup_definition: EhrLookupDefinition,
        lookup_plan_id: str,
    ) -> SourceLookupPlan:
        lookup_plan = lookup_definition.lookup_plans.get(lookup_plan_id)
        if lookup_plan is None:
            raise SourceAwareRetrievalError(
                f"EHR lookup definition for '{lookup_definition.ehr_vendor_id}' "
                f"has no lookup_plan '{lookup_plan_id}'."
            )
        return lookup_plan

    @staticmethod
    def _merge_lookup_plan_result(
        lookup_plan: SourceLookupPlan,
        steps: Mapping[str, Any],
    ) -> dict[str, Any]:
        payload = {"steps": steps}
        if lookup_plan.response.rows_path:
            if lookup_plan.response.rows_path.startswith("$steps."):
                rows_value = _evaluate_expression(
                    lookup_plan.response.rows_path,
                    inputs={},
                    steps=steps,
                )
            else:
                rows_value = _json_path(payload, lookup_plan.response.rows_path)
            if isinstance(rows_value, list):
                return {"rows": rows_value}
            if isinstance(rows_value, dict):
                return {"rows": [rows_value]}

        merge_strategy = lookup_plan.response.merge_strategy
        if merge_strategy == "append":
            rows: list[dict[str, Any]] = []
            for step_result in steps.values():
                rows.extend(step_result.get("rows", []))
            return {"rows": rows}

        merged: dict[str, Any] = {}
        for step_result in steps.values():
            step_rows = step_result.get("rows", [])
            if step_rows:
                merged.update(step_rows[0])
        return {"rows": [merged] if merged else []}

    def _adapter_registry(self) -> SourceAdapterRegistry:
        """Return an adapter registry, creating one for patched test instances."""
        registry = getattr(self, "adapter_registry", None)
        if registry is not None:
            return registry

        data_client = getattr(self, "data_client", None)
        query_builder = getattr(self, "query_builder", None)
        registry = SourceAdapterRegistry(
            sql_adapter=SqlSourceAdapter(
                data_client=data_client,
                query_builder=query_builder,
            ),
        )
        self.adapter_registry = registry
        return registry

    def _mapping_loader(self) -> SourceMappingDefinitionLoader:
        """Return a mapping loader, creating one for patched test instances."""
        loader = getattr(self, "mapping_loader", None)
        if loader is not None:
            return loader

        loader = SourceMappingDefinitionLoader(
            data_client=getattr(self, "data_client", None)
        )
        self.mapping_loader = loader
        return loader

    def _connection_resolver(self) -> SourceConnectionResolver:
        """Return a connection resolver, creating one for patched test instances."""
        resolver = getattr(self, "connection_resolver", None)
        if resolver is not None:
            return resolver

        resolver = SourceConnectionResolver(
            data_client=getattr(self, "data_client", None)
        )
        self.connection_resolver = resolver
        return resolver

    def _profile_loading_supported(self) -> bool:
        """Return whether this instance can load ES-backed mapping context."""
        get_doc_properties = getattr(self.data_client, "get_doc_properties", None)
        return inspect.iscoroutinefunction(get_doc_properties)

    @staticmethod
    def _extract_rows(result: dict[str, Any]) -> list[dict[str, Any]]:
        rows = result.get("rows", [])
        return rows if isinstance(rows, list) else []


def _render_templates(value: Any, params: Mapping[str, Any]) -> Any:
    placeholders = _placeholder_values(params)
    if isinstance(value, str):
        rendered = value
        for placeholder, replacement in placeholders.items():
            rendered = rendered.replace(f"{{{placeholder}}}", str(replacement))
        return rendered
    if isinstance(value, list):
        return [_render_templates(item, params) for item in value]
    if isinstance(value, dict):
        return {
            key: _render_templates(item, params)
            for key, item in value.items()
            if item is not None
        }
    return value


def _placeholder_values(params: Mapping[str, Any]) -> dict[str, Any]:
    values: dict[str, Any] = {}
    for key, value in params.items():
        if isinstance(value, dict):
            values.update(_placeholder_values(value))
            continue
        values[key.upper()] = value
        values[key] = value
    return values


def _to_plain_data(value: Any) -> Any:
    if hasattr(value, "model_dump"):
        data = value.model_dump(mode="json", by_alias=True, exclude_none=True)
        if hasattr(value, "items") and "rows" not in data:
            data["rows"] = data.get("items", [])
        return data
    if isinstance(value, list):
        return [_to_plain_data(item) for item in value]
    if isinstance(value, dict):
        return {key: _to_plain_data(item) for key, item in value.items()}
    return value


def _extract_row(row: Any, extract: Mapping[str, str]) -> dict[str, Any]:
    if not isinstance(row, dict):
        return {}
    return {field: _json_path(row, path) for field, path in extract.items()}


def _filter_rows(
    rows: list[Any],
    post_filter: Mapping[str, Any],
    *,
    params: Mapping[str, Any],
) -> list[Any]:
    field = post_filter.get("field")
    expected = post_filter.get("equals")
    if not isinstance(field, str):
        return rows

    expected = _render_templates(expected, params)
    if expected in (None, ""):
        return rows

    filtered: list[Any] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        actual = _json_path(row, f"$.{field}")
        if str(actual) == str(expected):
            filtered.append(row)
    return filtered


def _json_path(payload: Any, path: str | None) -> Any:
    if not path or path == "$":
        return payload
    if not path.startswith("$."):
        return None

    values = [payload]
    for raw_part in path[2:].split("."):
        next_values: list[Any] = []
        name, selector = _path_part(raw_part)
        for value in values:
            current = value
            if name:
                if not isinstance(current, dict):
                    continue
                current = current.get(name)
            if selector == "*":
                if isinstance(current, list):
                    next_values.extend(current)
            elif isinstance(selector, int):
                if isinstance(current, list) and 0 <= selector < len(current):
                    next_values.append(current[selector])
            else:
                next_values.append(current)
        values = next_values
    if any("[*]" in part for part in path.split(".")):
        return values
    return values[0] if values else None


def _path_part(part: str) -> tuple[str, str | int | None]:
    if part.endswith("[*]"):
        return part[:-3], "*"
    if part.endswith("]") and "[" in part:
        name, _, index_text = part[:-1].partition("[")
        if index_text.isdigit():
            return name, int(index_text)
    return part, None


def _resolve_step_inputs(
    configured_inputs: Mapping[str, Any],
    *,
    inputs: Mapping[str, Any],
    steps: Mapping[str, Any],
) -> dict[str, Any]:
    return {
        key: _evaluate_expression(value, inputs=inputs, steps=steps)
        for key, value in configured_inputs.items()
    }


def _evaluate_expression(
    expression: Any,
    *,
    inputs: Mapping[str, Any],
    steps: Mapping[str, Any],
) -> Any:
    if not isinstance(expression, str):
        return expression
    if expression.startswith("$inputs."):
        return _json_path(inputs, "$." + expression[len("$inputs.") :])
    if expression == "$item":
        return inputs.get("item")
    if expression.startswith("$steps."):
        step_path = expression[len("$steps.") :]
        step_id, _, remainder = step_path.partition(".")
        step_result = steps.get(step_id, {})
        value = _json_path(step_result, "$." + remainder) if remainder else step_result
        if value is None and remainder:
            rows = step_result.get("rows") if isinstance(step_result, dict) else None
            if isinstance(rows, list) and rows:
                value = _json_path(rows[0], "$." + remainder)
        return value
    if expression.startswith("$."):
        return _json_path(inputs, expression)
    return expression


def _apply_step_outputs(
    result: dict[str, Any],
    outputs: Mapping[str, Any],
) -> dict[str, Any]:
    if not outputs:
        return result
    rows = result.get("rows", [])
    if not rows:
        return result
    row = dict(rows[0])
    for key, expression in outputs.items():
        if isinstance(expression, str) and expression.startswith("$."):
            row[key] = _json_path(row, expression)
        else:
            row[key] = expression
    return {**result, "rows": [row, *rows[1:]]}


def _infer_for_each_param(
    lookup_method: SourceLookupMethod,
    params: Mapping[str, Any],
    item: Any,
) -> dict[str, Any]:
    for parameter in lookup_method.request.parameters:
        name = parameter.get("name")
        if name and parameter.get("required") and name not in params:
            return {str(name): item}
    return {}
