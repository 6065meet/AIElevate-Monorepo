"""Main module for initializing and running the Gateway Service API."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
from library_ai_tracing import setup_tracing

from app.core.config import settings
from app.models.models import HealthCheck
from app.utils.http_client import create_service_client
from app.utils.openapi_utils import ServiceInfo, setup_combined_docs
from app.utils.router_factory import create_service_router

# Define the services once
SERVICES = [
    ServiceInfo(
        url=settings.CLAIMS_ANALYTICS_SERVICE_URL,
        name="claims-analytics",
        display_name="Claims Analytics",
    ),
    ServiceInfo(
        url=settings.DATA_SERVICE_URL, name="data", display_name="Data Service"
    ),
    ServiceInfo(
        url=settings.WORKFLOW_SERVICE_URL,
        name="workflow",
        display_name="Workflow Service",
    ),
    ServiceInfo(
        url=settings.LLM_SERVICE_URL,
        name="llm",
        display_name="LLM Service",
    ),
    ServiceInfo(
        url=settings.CONNECTION_MANAGER_SERVICE_URL,
        name="connection-manager",
        display_name="Connection Manager",
    ),
    ServiceInfo(
        url=settings.CLAIM_SERVICE_URL, 
        name="claim",
        display_name="Claim Service",
    ),
    ServiceInfo(
        url=settings.DIFY_MANAGER_SERVICE_URL, 
        name="dify-manager",
        display_name="Dify Manager",
    ),
]

# Store service clients for cleanup
service_clients = []


@asynccontextmanager
async def lifespan(app: FastAPI):  # pragma: no cover
    """Set the lifespan of the Gateway Service."""
    # Create clients for all services
    for service in SERVICES:
        client = create_service_client(service.url)
        service_clients.append(client)
    
    yield
    
    # Close all service clients
    for client in service_clients:
        await client.aclose()


def create_app() -> FastAPI:
    """Initialize and configure the FastAPI application."""
    app = FastAPI(title="Gateway Service", version="1.0.0", lifespan=lifespan)

    # Setup CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Register routers for all services
    for service in SERVICES:
        app.include_router(
            create_service_router(
                service_url=service.url,
                service_name=service.name,
            ),
            tags=[f"{service.display_name}"],
        )

    # Setup combined API documentation
    setup_combined_docs(app, SERVICES)

    # Register error handlers

    return app


# Create the application
app = create_app()

# Setup tracing using library_ai_tracing
setup_tracing(app)

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging("service-ai-gateway")

# Setup logging
logger = setup_logging("service-ai-gateway")
# Log all settings at startup using structured log
logger.info("Service configuration settings loaded", metadata=settings.model_dump())

GlobalErrorHandler(logger).register_error_handlers(app)


@app.get(
    "/",
    response_description="Return HTTP Status Code 200 (OK) when healthy.",
)
def healthcheck() -> HealthCheck:
    """Perform a healthcheck on a Health Check Endpoint.

    Returns:
        HealthCheck: Returns a JSON response with the health status.

    """
    return HealthCheck(status="OK")