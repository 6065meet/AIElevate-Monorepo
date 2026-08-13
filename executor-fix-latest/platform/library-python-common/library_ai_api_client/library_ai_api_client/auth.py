import time
from httpx import Auth, Request


class APITokenAuth(Auth):
    """Authentication class using a token for API requests.

    Adds the token to requests using the X-Authentication header.
    """

    def __init__(self, token):
        """Initialize with an authentication token.

        Args:
            token (str): The authentication token for requests.
        """
        self.token = token

    def auth_flow(self, request):
        """Authenticate a request with the token.

        Args:
            request (Request): The request to authenticate.

        Yields:
            Request: The authenticated request.
        """
        request.headers["X-Authentication"] = self.token
        yield request

    def set_token(self, token):
        """Update the authentication token.

        Args:
            token (str): The new authentication token.
        """
        self.token = token


class DifyLoginAuth(Auth):
    """Authentication with username/password and token refresh.

    Uses Bearer token authentication and automatically refreshes
    expired tokens when receiving 401 responses.
    """

    requires_response_body = True

    def __init__(
        self,
        username: str,
        password,
        base_url,
        refresh_url=None,
        access_token=None,
        refresh_token=None,
    ):
        """Initialize with authentication credentials.

        Args:
            username (str): The username for authentication.
            password (str): The password for authentication.
            base_url (str): The base URL of the API.
            refresh_url (str, optional): URL endpoint for token refresh.
            access_token (str, optional): Initial access token if available.
            refresh_token (str, optional): Initial refresh token if available.
        """
        self.username = username
        self.password = password
        self.base_url = base_url
        self.access_token = access_token
        self.refresh_token = refresh_token
        self.refresh_url = refresh_url

    def auth_flow(self, request):
        """Authenticate a request and handle token refresh if needed.

        Adds the access token and refreshes it on authentication failures.

        Args:
            request (Request): The request to authenticate.

        Yields:
            Request: The authenticated request.
        """
        request.headers["Authorization"] = f"Bearer {self.access_token}"
        response = yield request

        if response.status_code == 401:
            # Delegate to _refresh_tokens_with_retry for consistent retry logic
            refresh_gen = self._refresh_tokens_with_retry()
            
            try:
                # Start the refresh process
                refresh_request = next(refresh_gen)
                
                while True:
                    refresh_response = yield refresh_request
                    try:
                        refresh_request = refresh_gen.send(refresh_response)
                    except StopIteration:
                        # Refresh completed successfully
                        break
                        
            except ValueError as e:
                # Re-raise the error from _refresh_tokens_with_retry
                raise e
            
            # Update the request with the new token and retry
            request.headers["Authorization"] = f"Bearer {self.access_token}"
            response = yield request

    def _refresh_tokens_with_retry(self):
        """Refresh authentication tokens with retry logic.
        
        Implements the core retry mechanism with exponential backoff delays.
        Used by auth_flow for consistent retry behavior.
        
        Raises:
            ValueError: If token refresh fails after all retry attempts.
        """
        refresh_request = self.build_refresh_request()
        max_retries = 3
        last_error = None
        
        for attempt in range(max_retries):
            try:
                refresh_response = yield refresh_request
                
                # Check if refresh request was successful
                if refresh_response.status_code == 200:
                    self.update_tokens(refresh_response)
                    return  # Success, exit the function
                else:
                    last_error = f"Refresh failed with status {refresh_response.status_code}: {refresh_response.text}"
                    if attempt == max_retries - 1:  # Last attempt
                        raise ValueError(f"Token refresh failed after {max_retries} attempts. Last error: {last_error}")
                    else:
                        # Sleep for 10 seconds before retrying (except on last attempt)
                        time.sleep(10)
            except Exception as e:
                last_error = str(e)
                if attempt == max_retries - 1:  # Last attempt
                    raise ValueError(f"Token refresh failed after {max_retries} attempts. Last error: {last_error}")
                else:
                    # Sleep for 10 seconds before retrying (except on last attempt)
                    time.sleep(10)

    def build_refresh_request(self):
        """Build a request to refresh the authentication tokens.

        Returns:
            Request: A request to obtain fresh authentication tokens.
        """
        payload = {"email": self.username, "password": self.password}
        headers = {"Content-Type": "application/json"}
        return Request(
            method="POST",
            url=f"{self.base_url}/console/api/login",
            json=payload,
            headers=headers,
        )

    def update_tokens(self, response):
        """Update the tokens from a refresh response.

        Args:
            response (Response): The response with new tokens.
        """
        try:
            response_data = response.json()
        except Exception as e:
            raise ValueError(f"Failed to parse response JSON: {e}. Response: {response.text}")
        
        if "data" not in response_data:
            raise ValueError(f"Missing 'data' field in response. Response: {response_data}")
        
        data = response_data["data"]
        
        if not isinstance(data, dict):
            raise ValueError(f"'data' field is not a dictionary. Response: {response_data}")
        
        self.access_token = data["access_token"]
        self.refresh_token = data["refresh_token"]
