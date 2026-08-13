"""Utility functions for creating a reverse proxy."""

import httpx
from fastapi import HTTPException, Request, Response
from fastapi.responses import JSONResponse
from library_ai_logging.logging_config import setup_logging

from app.utils.http_client import shared_http_client

# Setup logger
logger = setup_logging("service-ai-gateway")


class ProxyHandler:
    """A generic proxy handler to forward requests with authentication."""

    def __init__(
        self,
        service_url: str,
        timeout: int = 30000,
    ):
        """Initialize the proxy handler.

        Args:
            service_url (str): The base URL of the target service.
            timeout (int, optional): Timeout for proxy requests. Defaults to 10 seconds.

        """
        self.service_url = service_url
        self.timeout = timeout

    async def handle_http_request(self, url, request_function, method, **kwargs):
        """Make an asynchronous HTTP request to the specified URL.

        Args:
            url (str): The target URL for the request.
            request_function (callable): The async function to perform the request.
            method (str): The HTTP method (e.g., 'GET', 'POST').
            **kwargs: Additional parameters for the request function.

        Returns:
            Response: The response from the HTTP request.

        Raises:
            HTTPException: For HTTP errors (4xx, 5xx) and request errors
            (network issues).

        """
        try:
            logger.info(f"Making request to {url} with method {method}")
            response = await request_function(method=method, url=url, **kwargs)
            response.raise_for_status()
            logger.info(f"Response from {url}: {response.status_code}")

            return Response(
                content=response.content,
                status_code=response.status_code,
                headers=dict(response.headers),
            )
        except httpx.HTTPStatusError as http_err:
            logger.error(
                f"Error {http_err.response.status_code} from {url}: {http_err}"
            )
            raise HTTPException(
                status_code=http_err.response.status_code,
                detail=f"Upstream error: {http_err.response.text}",
            ) from http_err
        except httpx.RequestError as req_err:
            logger.error(f"Request error to {url}: {req_err}")
            raise HTTPException(
                status_code=502,
                detail="Bad gateway: Unable to reach the upstream service",
            ) from req_err
        except Exception as e:
            logger.error(f"Unexpected error while forwarding request to {url}: {e}")
            raise HTTPException(
                status_code=500,
                detail="Internal server error",
            ) from e

    async def forward_request(self, request: Request, path: str, **kwargs):
        """Authenticate, authorizes, and forwards the request.

        Args:
            request (Request): The incoming FastAPI request.
            path (str): The request path to append to the service URL.
            **kwargs: Additional keyword arguments to pass to the forwarded request.


        Returns:
            JSON response from the actual service or an HTTPException on failure.

        """
        # Forward request to the backend service
        url = f"{self.service_url}{path}"
        response = await self.handle_http_request(
            url=url,
            request_function=shared_http_client.request,
            method=request.method,
            headers={
                k: v
                for k, v in request.headers.items()
                if k.lower() not in ["host", "content-length"]
            },
            content=await request.body(),
            **kwargs,
        )
        return response

    async def service_openapi(self):
        """Retrieve the OpenAPI specification for the service."""
        url = f"{self.service_url}/openapi.json"

        try:
            logger.info(f"Fetching OpenAPI schema from {url}")
            response = await shared_http_client.get(url)

            # Don't raise exceptions, handle all status codes gracefully
            if response.status_code == 200:
                # Parse and return the JSON schema
                try:
                    schema = response.json()
                    logger.info(f"Successfully fetched OpenAPI schema from {url}")
                    return JSONResponse(content=schema)
                except Exception as e:
                    logger.error(f"Error parsing JSON from {url}: {e}")
            else:
                logger.warning(
                    f"Non-200 status code ({response.status_code}) from {url}"
                )

        except Exception as e:
            logger.error(f"Error fetching schema from {url}: {e}")

        # If we get here, something went wrong - return empty schema as fallback
        # This ensures we ALWAYS return a valid schema, never an error
        empty_schema = {
            "openapi": "3.0.2",
            "info": {
                "title": "Service API",
                "version": "1.0.0",
                "description": "Service schema unavailable. The service may be offline.",  # noqa: E501
            },
            "paths": {},
        }

        return JSONResponse(content=empty_schema)
