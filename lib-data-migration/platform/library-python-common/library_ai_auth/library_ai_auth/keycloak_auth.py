import requests
import time
from cachetools import TTLCache
from jose import jwt, JWTError
from jose.utils import base64url_decode
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import serialization
from core.library_ai_logging.logging_config import setup_logging
from fastapi import HTTPException, Security
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

logger = setup_logging("keycloak-auth")
bearer_scheme = HTTPBearer()

class KeycloakAuth:
    def __init__(self, keycloak_url, realm, client_id, client_secret):
        self.keycloak_url = keycloak_url
        self.realm = realm
        self.client_id = client_id
        self.client_secret = client_secret
        self.token_url = f"{self.keycloak_url}/realms/{self.realm}/protocol/openid-connect/token"
        self.jwks_url = f"{self.keycloak_url}/realms/{self.realm}/protocol/openid-connect/certs"
        self.refresh_token = None
        self.token_expiry = 0

        # Caching
        self.token_cache = TTLCache(maxsize=10, ttl=300)
        self.public_keys = TTLCache(maxsize=1, ttl=3600)

        # Session for efficient requests
        self.session = requests.Session()

    def get_access_token(self):
        """Get a cached access token or request a new one if expired."""
        if "access_token" in self.token_cache and time.time() < self.token_expiry:
            return self.token_cache["access_token"]

        return self.request_new_access_token()

    def request_new_access_token(self):
        """Request a new access token using client credentials."""
        payload = {
            "client_id": self.client_id,
            "client_secret": self.client_secret,
            "grant_type": "client_credentials",
        }

        try:
            response = self.session.post(self.token_url, data=payload)
            response.raise_for_status()
        except requests.exceptions.RequestException as e:
            logger.error(f"Failed to obtain token: {str(e)}")
            raise RuntimeError(f"Failed to obtain token: {str(e)}")

        data = response.json()
        self.token_cache["access_token"] = data["access_token"]
        self.token_expiry = time.time() + data["expires_in"] - 10  # Buffer
        self.refresh_token = data.get("refresh_token")

        return data["access_token"]

    def fetch_keycloak_public_keys(self):
        """Fetch and cache Keycloak's public keys."""
        if "keys" in self.public_keys:
            return self.public_keys["keys"]

        try:
            response = self.session.get(self.jwks_url)
            response.raise_for_status()
        except requests.exceptions.RequestException as e:
            logger.error(f"Failed to fetch JWKS: {e}")
            raise RuntimeError(f"Failed to fetch JWKS: {e}")

        jwks = response.json()
        key_dict = {
            jwk["kid"]: self.jwk_to_pem(jwk)
            for jwk in jwks.get("keys", [])
            if "kid" in jwk and "n" in jwk and "e" in jwk
        }

        if not key_dict:
            logger.error("No valid public keys found")
            raise ValueError("No valid public keys found in JWKS response")

        self.public_keys["keys"] = key_dict
        return key_dict

    def decode_jwt(self, token):
        """Decode and validate a JWT using Keycloak's public keys."""
        try:
            headers = jwt.get_unverified_header(token)
            kid = headers.get("kid")
            keys = self.fetch_keycloak_public_keys()

            if kid not in keys:
                logger.error(f"Unknown kid: {kid}")
                raise ValueError("Invalid key identifier in token")

            return jwt.decode(token, keys[kid], algorithms=["RS256"], audience=self.client_id)
        except JWTError as e:
            logger.error(f"JWT verification failed: {str(e)}")
            raise RuntimeError(f"JWT verification failed: {str(e)}")
        
    def jwk_to_pem(self, jwk):
        """Convert a JWK to a PEM-formatted RSA public key."""
        n = int.from_bytes(base64url_decode(jwk["n"].encode()), byteorder="big")
        e = int.from_bytes(base64url_decode(jwk["e"].encode()), byteorder="big")

        public_numbers = rsa.RSAPublicNumbers(e, n)
        public_key = public_numbers.public_key()

        return public_key.public_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PublicFormat.SubjectPublicKeyInfo
        )

    def validate_token(self, token: str):
        """Decodes and validates a JWT, returning the decoded token."""
        try:
            return self.decode_jwt(token)
        except Exception as e:
            logger.error(f"Invalid token: {str(e)}")
            raise HTTPException(status_code=401, detail=f"Invalid token: {str(e)}")

    def check_user_permissions(self, decoded_token: dict, required_roles: list[str]):
        """Verify that the decoded JWT contains the required roles."""
        roles = decoded_token.get("realm_access", {}).get("roles", [])

        for role in required_roles:
            if role not in roles:
                logger.error(f"Missing required role: {role}")
                raise HTTPException(status_code=403, detail=f"Access denied: Missing role '{role}'")

        return True

    def get_current_user(
        self, 
        credentials: HTTPAuthorizationCredentials = Security(bearer_scheme), 
        required_roles: list[str] = []
    ):
        """
        FastAPI dependency for authenticating users and checking roles.
        """
        token = credentials  # Extract Bearer token

        decoded_token = self.validate_token(token)  # Step 1: Authenticate
        self.check_user_permissions(decoded_token, required_roles)  # Step 2: Authorize

        return decoded_token  # Return decoded JWT payload