"""FastAPI application for {{ cookiecutter.project_name }}."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
from library_ai_tracing import setup_tracing

from app.core.config import settings
from app.utils.error_handler import register_error_handlers

#from app.api.v1.endpoints import example

app = FastAPI(title="{{ cookiecutter.project_name }}", version="1.0.0")

# Setup tracing
setup_tracing(app)

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging("{{ cookiecutter.project_slug }}")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow only specific origin
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods (GET, POST, etc.)
    allow_headers=["*"],  # Allow all headers
)

# Setup logging
logger = setup_logging("{{ cookiecutter.project_slug }}")
logger.info("Service configuration settings loaded", metadata=settings.model_dump())

# Register REST API for example
# app.include_router(example.router, prefix="/api/v1/example", tags=["Example"])

# Register error handlers
register_error_handlers(app)

@app.get("/")
def health_check():
    """Health check endpoint to verify the API is running."""
    return {"status": "Healthy"}

