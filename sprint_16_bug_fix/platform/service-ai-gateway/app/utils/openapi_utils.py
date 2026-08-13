"""Utility for managing combined OpenAPI documentation."""

import asyncio
import logging
from typing import Any

import httpx
from fastapi import FastAPI
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import JSONResponse

logger = logging.getLogger("service-ai-gateway")


class ServiceInfo:
    """Information about a service to be included in the gateway."""

    def __init__(self, url: str, name: str, display_name: str = None):
        """Store service information for gateway registration.

        Args:
            url (str): Service endpoint URL.
            name (str): Service identifier.
            display_name (str, optional): Human-readable name. Defaults to formatted name.

        """  # noqa: E501
        self.url = url
        self.name = name
        self.display_name = display_name or name.replace("_", " ").title()


def update_refs(obj: Any, service_name: str) -> None:
    """Recursively update $ref pointers in an object to add service name prefix."""
    if isinstance(obj, dict):
        for key, value in list(obj.items()):
            if key == "$ref" and isinstance(value, str):
                # Assuming references are in the format "#/components/schemas/SomeSchema"  # noqa: E501
                parts = value.split("/")
                if len(parts) >= 4 and parts[0] == "#" and parts[1] == "components":
                    # Use the exact service_name for the prefix
                    schema_name = parts[-1]
                    parts[-1] = f"{service_name}_{schema_name}"
                    obj[key] = "/".join(parts)
            elif isinstance(value, (dict, list)):
                update_refs(value, service_name)
    elif isinstance(obj, list):
        for item in obj:
            if isinstance(item, (dict, list)):
                update_refs(item, service_name)


async def fetch_service_schema(service: ServiceInfo) -> dict[str, Any]:
    """Fetch OpenAPI schema from a service and modify paths with service name prefix."""
    try:
        url = f"{service.url}/openapi.json"
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(url)
            response.raise_for_status()
            schema = response.json()

            # Create a main tag for this service
            service_tag = f"{service.display_name} API"

            # Prefix paths with service name
            modified_paths = {}
            for path, data in schema.get("paths", {}).items():
                new_path = f"/{service.name}{path}"
                modified_paths[new_path] = data

                # Modify operations
                for operation in data.values():
                    if isinstance(operation, dict):
                        # Set single service tag
                        operation["tags"] = [service_tag]

                        # Prefix operation ID if it exists
                        if "operationId" in operation:
                            operation["operationId"] = (
                                f"{service.name}_{operation['operationId']}"
                            )

                        # Add service name to summary if it exists
                        if "summary" in operation:
                            operation["summary"] = (
                                f"[{service.display_name}] {operation['summary']}"
                            )

                        # Update schema references in responses
                        if "responses" in operation:
                            update_refs(operation["responses"], service.name)

                        # Update schema references in parameters
                        if "parameters" in operation:
                            update_refs(operation["parameters"], service.name)

                        # Update schema references in requestBody
                        if "requestBody" in operation:
                            update_refs(operation["requestBody"], service.name)

            # Update component references within component definitions
            if "components" in schema:
                for _component_type, components in schema["components"].items():
                    for _component_name, component in components.items():
                        update_refs(component, service.name)

            return {
                "paths": modified_paths,
                "tags": [
                    {
                        "name": service_tag,
                        "description": f"API endpoints for the {service.display_name} service",  # noqa: E501
                        "x-displayName": service.display_name,
                    }
                ],
                "components": schema.get("components", {}),
            }
    except Exception as e:
        logger.error(f"Error fetching schema for {service.name}: {str(e)}")
        return {"paths": {}, "components": {}, "tags": []}


async def generate_combined_schema(services: list[ServiceInfo]) -> dict[str, Any]:
    """Generate a combined OpenAPI schema from multiple services."""
    # Base schema
    base_schema = {
        "openapi": "3.0.2",
        "info": {
            "title": "Gateway Service API",
            "version": "1.0.0",
            "description": "Combined API for all services",
        },
        "paths": {},
        "components": {"schemas": {}},
        "tags": [],
    }

    # Fetch all schemas concurrently
    tasks = [fetch_service_schema(service) for service in services]
    schemas = await asyncio.gather(*tasks)

    # Associate each schema with its service
    service_schemas = list(zip(services, schemas, strict=False))

    # Merge all schemas
    for service, schema in service_schemas:
        base_schema["paths"].update(schema["paths"])
        base_schema["tags"].extend(schema.get("tags", []))

        # Merge components - using service.name as the prefix consistently
        for component_type, components in schema.get("components", {}).items():
            if component_type not in base_schema["components"]:
                base_schema["components"][component_type] = {}

            # Use service.name for prefixing consistently
            for name, component in components.items():
                prefixed_name = f"{service.name}_{name}"
                base_schema["components"][component_type][prefixed_name] = component

    return base_schema


def setup_combined_docs(app: FastAPI, services: list[ServiceInfo]):
    """Configure FastAPI app to use combined documentation."""
    # Remove existing docs routes
    routes_to_remove = []
    for route in app.routes:
        if route.path in ["/docs", "/openapi.json"]:
            routes_to_remove.append(route)

    for route in routes_to_remove:
        app.routes.remove(route)

    # Add combined docs routes
    @app.get("/docs", include_in_schema=False)
    async def get_docs():
        """Serve Swagger UI for combined API documentation."""
        return get_swagger_ui_html(
            openapi_url="/openapi.json",
            title="Gateway API - All Services",
            swagger_ui_parameters={
                "docExpansion": "none",  # Collapsed by default
                "tagsSorter": "alpha",  # Alphabetical tag sorting
                "operationsSorter": "alpha",  # Alphabetical operations sorting
            },
        )

    @app.get("/openapi.json", include_in_schema=False)
    async def get_openapi():
        """Serve combined OpenAPI schema."""
        return JSONResponse(await generate_combined_schema(services))
