"""Utility functions for creating FastAPI routers and aggregating OpenAPI schemas."""

from fastapi import APIRouter, Request
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import JSONResponse

from app.utils.proxy_handler import ProxyHandler


def create_service_router(
    service_url: str,
    service_name: str,
):
    """Create a FastAPI router for forwarding requests to a specific backend service."""
    router = APIRouter()
    proxy = ProxyHandler(service_url=service_url)

    # Define specific routes FIRST
    @router.get(f"/{service_name}/openapi.json", include_in_schema=False)
    async def service_openapi():
        """Proxy the OpenAPI JSON from the actual service."""
        return await proxy.service_openapi()

    @router.get(f"/{service_name}/docs", include_in_schema=False)
    async def service_swagger_ui_html():
        """Return custom Swagger UI HTML for the specific service."""
        return get_swagger_ui_html(
            openapi_url=f"/{service_name}/openapi.json",
            title=f"{service_name.title()} - Swagger UI",
        )

    # Define catch-all route
    @router.api_route(
        f"/{service_name}{{path:path}}",
        methods=["GET", "POST", "PUT", "DELETE", "PATCH"],
    )
    async def upstream_forward_request(request: Request, path: str):
        """Forward requests to the backend service."""
        # Skip specific paths that we handle separately
        if path in ["/docs", "/openapi.json"]:
            # Just return a simple response if these paths are caught
            return JSONResponse({"detail": "Path not found"}, status_code=404)
        return await proxy.forward_request(request, path, params=request.query_params)

    return router
