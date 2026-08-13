"""Utility functions for creating a reverse proxy."""

import json

import httpx
from fastapi import HTTPException, Request, Response
from fastapi.responses import JSONResponse
from library_ai_logging.logging_config import setup_logging

from app.utils.http_client import create_service_client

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
        self.client = create_service_client(service_url)

    async def handle_http_request(self, method: str, url: str, **kwargs):
        """Make an asynchronous HTTP request to the specified URL.

        Args:
            method (str): The HTTP method (e.g., 'GET', 'POST').
            url (str): The target URL for the request.
            **kwargs: Additional parameters for the request function.

        Returns:
            Response: The response from the HTTP request.

        Raises:
            HTTPException: For HTTP errors (4xx, 5xx) and request errors
            (network issues).

        """
        try:
            logger.info(f"Making request to {url} with method {method}")
            
            # Extract the path from the full URL (remove the base URL part)
            path = url.replace(self.service_url, "")
            if not path.startswith("/"):
                path = "/" + path
            
            # Get headers and content from kwargs
            headers = kwargs.get('headers', {})
            content = kwargs.get('content')
            params = kwargs.get('params', {})
            
            # Use the appropriate method from APIClient based on HTTP method
            http_method = getattr(self.client, method.lower())
            
            # Prepare request arguments based on method type
            request_args = {
                'endpoint': path,
                'headers': headers,
                'raise_for_status': False,  # We'll handle status codes ourselves
                'timeout': self.timeout / 1000.0  # Convert to seconds
            }
            
            # For methods that can have a body (POST, PUT, etc.)
            if method.upper() in ['POST', 'PUT', 'PATCH'] and content:
                # Check if content is JSON
                content_type = headers.get('content-type', '').lower()
                if 'application/json' in content_type:
                    try:
                        # Parse bytes to JSON for APIClient
                        json_data = json.loads(content.decode('utf-8'))
                        request_args['data'] = json_data
                    except (json.JSONDecodeError, UnicodeDecodeError) as e:
                        logger.error(f"Failed to parse JSON content: {e}")
                        raise HTTPException(
                            status_code=400,
                            detail="Invalid JSON content"
                        ) from e
                else:
                    # For non-JSON content, we need to handle it differently
                    # Since APIClient expects JSON, let's try to send it as raw data
                    # by using the _request method directly if available
                    try:
                        # Try using the internal _request method with raw data
                        if hasattr(self.client, '_request'):
                            response = await self.client._request(
                                method=method,
                                endpoint=path,
                                data=content,  # Pass raw bytes
                                headers=headers,
                                raise_for_status=False,
                                timeout=self.timeout / 1000.0
                            )
                        else:
                            # Fallback: try to send as string
                            request_args['data'] = content.decode(
                                'utf-8', errors='ignore'
                            )
                            response = await http_method(**request_args)
                    except Exception as e:
                        logger.error(f"Failed to handle non-JSON content: {e}")
                        raise HTTPException(
                            status_code=500,
                            detail="Unsupported content type for proxy"
                        ) from e
                    else:
                        logger.info(f"Response from {url}: {response.status_code}")
                        return Response(
                            content=response.content,
                            status_code=response.status_code,
                            headers=dict(response.headers),
                        )
            
            # For GET and DELETE, include params if any
            if method.upper() in ['GET', 'DELETE'] and params:
                request_args['params'] = params
            
            # Make the request
            response = await http_method(**request_args)
            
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
        
        # Prepare request kwargs
        request_kwargs = {
            'headers': {
                k: v
                for k, v in request.headers.items()
                if k.lower() not in ["host", "content-length"]
            }
        }
        
        # Only include content for methods that can have a body
        if request.method.upper() in ['POST', 'PUT', 'PATCH']:
            request_kwargs['content'] = await request.body()
        
        # Include query parameters if any
        if request.query_params:
            request_kwargs['params'] = dict(request.query_params)
        
        response = await self.handle_http_request(
            method=request.method,
            url=url,
            **request_kwargs
        )
        return response

    async def service_openapi(self):
        """Retrieve the OpenAPI specification for the service."""
        try:
            logger.info(f"Fetching OpenAPI schema from {self.service_url}")
            response = await self.client.get("/openapi.json")

            # Don't raise exceptions, handle all status codes gracefully
            if response.status_code == 200:
                # Parse and return the JSON schema
                try:
                    schema = response.json()
                    logger.info(
                        f"Successfully fetched OpenAPI schema from {self.service_url}"
                    )
                    return JSONResponse(content=schema)
                except Exception as e:
                    logger.error(f"Error parsing JSON from {self.service_url}: {e}")
            else:
                logger.warning(
                    f"Non-200 status code ({response.status_code}) from "
                    f"{self.service_url}"
                )

        except Exception as e:
            logger.error(f"Error fetching schema from {self.service_url}: {e}")

        # If we get here, something went wrong - return empty schema as fallback
        # This ensures we ALWAYS return a valid schema, never an error
        empty_schema = {
            "openapi": "3.0.2",
            "info": {
                "title": "Service API",
                "version": "1.0.0",
                "description": "Service schema unavailable. "
                "The service may be offline.",
            },
            "paths": {},
        }

        return JSONResponse(content=empty_schema)