"""Error handler module for FastAPI global exception handling."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from httpx import HTTPStatusError
from starlette.exceptions import HTTPException as StarletteHTTPException

from .logging_config import setup_logging


class GlobalErrorHandler:
    """Global error handler for FastAPI applications."""

    def __init__(self, logger_name: str):
        """Initialize the error handler with a logger.

        Args:
            logger_name: The name of the service for logging

        """
        self.logger = setup_logging(logger_name)

    def register_error_handlers(self, app: FastAPI):
        """Register global error handlers for the FastAPI application."""

        @app.exception_handler(StarletteHTTPException)
        async def http_exception_handler(request: Request, exc: StarletteHTTPException):
            """Handle HTTP exceptions and return a JSON response."""
            self.logger.error(
                f"HTTP error: {exc.detail} (status code: {exc.status_code}) - "
                f"URL: {request.method} {request.url}"
            )
            return JSONResponse(
                status_code=exc.status_code,
                content={"detail": exc.detail},
            )

        @app.exception_handler(HTTPStatusError)
        async def http_error_handler(request: Request, exc: HTTPStatusError):
            """Handle custom HTTP errors and return a JSON response."""
            self.logger.error(
                f"HTTP error: {exc.response.text} "
                f"(status code: {exc.response.status_code}) - "
                f"Request URL: {exc.request.method} {exc.request.url}"
            )
            if exc.response.status_code == 408:
                # reraise timeouts as 504 Gateway Timeout
                return JSONResponse(
                    status_code=504,
                    content={
                        "detail": f"Internal request to {exc.request.url} timed out"
                    },
                )
            elif exc.response.status_code == 404:
                # pass 404s along
                return JSONResponse(
                    status_code=exc.response.status_code,
                    content=exc.response.json(),
                )
            else:
                raise exc  # re-raise other HTTP errors

        @app.exception_handler(RequestValidationError)
        async def validation_exception_handler(
            request: Request, exc: RequestValidationError
        ):
            """Handle validation errors and return a JSON response."""
            sanitized_errors = []
            for error in exc.errors():
                if "ctx" in error:
                    # Convert any non-serializable ctx values to strings
                    error["ctx"] = {k: str(v) for k, v in error["ctx"].items()}
                sanitized_errors.append(error)

            self.logger.error(
                f"Validation error: {sanitized_errors} - "
                f"URL: {request.method} {request.url}"
            )

            return JSONResponse(
                status_code=422,
                content={"detail": sanitized_errors},
            )

        @app.exception_handler(Exception)
        async def generic_exception_handler(request: Request, exc: Exception):
            """Handle generic exceptions and return a JSON response."""
            self.logger.exception(
                f"Unexpected error: {str(exc)} - "
                f"URL: {request.method} {request.url}"
            )
            return JSONResponse(
                status_code=500,
                content={"detail": f"Internal server error: {str(exc)}"},
            )
