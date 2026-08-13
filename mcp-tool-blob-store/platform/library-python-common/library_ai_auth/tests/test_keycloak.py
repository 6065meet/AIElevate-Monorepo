import pytest
import time
import responses
from jose import jwt
from keycloak_auth import KeycloakAuth  # Adjust based on your module location
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import serialization
from jose.utils import base64url_encode

# Mock Keycloak settings
KEYCLOAK_URL = "https://auth.example.com"
REALM = "test-realm"
CLIENT_ID = "test-client"
CLIENT_SECRET = "test-secret"

# Mock JWKS (JSON Web Key Set) with a real RSA key
def generate_rsa_key():
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_key = private_key.public_key()

    # Convert public key to JWKS format
    public_numbers = public_key.public_numbers()
    jwk = {
        "kty": "RSA",
        "kid": "test-key-1",
        "use": "sig",
        "alg": "RS256",
        "n": base64url_encode(public_numbers.n.to_bytes(256, "big")).decode("utf-8"),
        "e": base64url_encode(public_numbers.e.to_bytes(3, "big")).decode("utf-8"),
    }

    return private_key, public_key, jwk

PRIVATE_KEY, PUBLIC_KEY, JWK = generate_rsa_key()
JWKS_RESPONSE = {"keys": [JWK]}

def generate_jwt(payload, private_key):
    pem_private_key = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ).decode("utf-8")  # Convert to string for compatibility

    return jwt.encode(payload, pem_private_key, algorithm="RS256", headers={"kid": JWK["kid"]})

@pytest.fixture
def keycloak_auth():
    """Fixture to create a KeycloakAuth instance."""
    return KeycloakAuth(KEYCLOAK_URL, REALM, CLIENT_ID, CLIENT_SECRET)

@responses.activate
def test_request_new_access_token(keycloak_auth):
    """Test retrieving a new access token."""
    responses.add(
        responses.POST,
        f"{KEYCLOAK_URL}/realms/{REALM}/protocol/openid-connect/token",
        json={"access_token": "test-access-token", "expires_in": 300},
        status=200,
    )

    token = keycloak_auth.request_new_access_token()
    assert token == "test-access-token"
    assert "access_token" in keycloak_auth.token_cache

@responses.activate
def test_get_access_token_cached(keycloak_auth):
    """Test retrieving a cached access token."""
    keycloak_auth.token_cache["access_token"] = "cached-token"
    keycloak_auth.token_expiry = time.time() + 100  # Token still valid

    token = keycloak_auth.get_access_token()
    assert token == "cached-token"

@responses.activate
def test_get_access_token_expired(keycloak_auth):
    """Test retrieving a new access token when the cached one is expired."""
    keycloak_auth.token_cache["access_token"] = "expired-token"
    keycloak_auth.token_expiry = time.time() - 10  # Expired

    responses.add(
        responses.POST,
        f"{KEYCLOAK_URL}/realms/{REALM}/protocol/openid-connect/token",
        json={"access_token": "new-token", "expires_in": 300},
        status=200,
    )

    token = keycloak_auth.get_access_token()
    assert token == "new-token"

@responses.activate
def test_fetch_keycloak_public_keys(keycloak_auth):
    """Test fetching Keycloak public keys."""
    responses.add(
        responses.GET,
        f"{KEYCLOAK_URL}/realms/{REALM}/protocol/openid-connect/certs",
        json=JWKS_RESPONSE,
        status=200,
    )

    keys = keycloak_auth.fetch_keycloak_public_keys()
    assert JWK["kid"] in keys
    assert isinstance(keys[JWK["kid"]], bytes)  # PEM format

@responses.activate
def test_decode_valid_jwt(keycloak_auth):
    """Test decoding a valid JWT."""
    responses.add(
        responses.GET,
        f"{KEYCLOAK_URL}/realms/{REALM}/protocol/openid-connect/certs",
        json=JWKS_RESPONSE,
        status=200,
    )

    payload = {"sub": "1234567890", "name": "John Doe", "aud": CLIENT_ID}
    token = generate_jwt(payload, PRIVATE_KEY)

    decoded = keycloak_auth.decode_jwt(token)
    assert decoded["sub"] == "1234567890"
    assert decoded["name"] == "John Doe"

@responses.activate
def test_decode_invalid_jwt(keycloak_auth):
    """Test decoding an invalid JWT with a different key."""
    responses.add(
        responses.GET,
        f"{KEYCLOAK_URL}/realms/{REALM}/protocol/openid-connect/certs",
        json=JWKS_RESPONSE,
        status=200,
    )

    payload = {"sub": "1234567890", "name": "John Doe", "aud": CLIENT_ID}
    wrong_private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    token = generate_jwt(payload, wrong_private_key)

    with pytest.raises(RuntimeError, match="JWT verification failed"):
        keycloak_auth.decode_jwt(token)

@responses.activate
def test_jwks_missing_keys(keycloak_auth):
    """Test handling of a JWKS response with missing keys."""
    responses.add(
        responses.GET,
        f"{KEYCLOAK_URL}/realms/{REALM}/protocol/openid-connect/certs",
        json={},
        status=200,
    )

    with pytest.raises(ValueError, match="No valid public keys found in JWKS response"):
        keycloak_auth.fetch_keycloak_public_keys()

@responses.activate
def test_get_authenticated_headers(keycloak_auth):
    """Test that authenticated headers are correctly formed."""
    responses.add(
        responses.POST,
        f"{KEYCLOAK_URL}/realms/{REALM}/protocol/openid-connect/token",
        json={"access_token": "header-test-token", "expires_in": 300},
        status=200,
    )

    headers = keycloak_auth.get_authenticated_headers()
    assert headers == {"Authorization": "Bearer header-test-token"}

@responses.activate
def test_check_user_permissions_success(keycloak_auth):
    """Test checking user permissions when user has the required role."""
    responses.add(
        responses.GET,
        f"{KEYCLOAK_URL}/realms/{REALM}/protocol/openid-connect/certs",
        json=JWKS_RESPONSE,
        status=200,
    )

    payload = {
        "sub": "user123",
        "realm_access": {"roles": ["admin", "user"]},
        "aud": CLIENT_ID,
    }
    token = generate_jwt(payload, PRIVATE_KEY)

    assert keycloak_auth.check_user_permissions(token, ["admin"]) is True

@responses.activate
def test_check_user_permissions_failure(keycloak_auth):
    """Test checking user permissions when user lacks the required role."""
    responses.add(
        responses.GET,
        f"{KEYCLOAK_URL}/realms/{REALM}/protocol/openid-connect/certs",
        json=JWKS_RESPONSE,
        status=200,
    )

    payload = {
        "sub": "user123",
        "realm_access": {"roles": ["user"]},
        "aud": CLIENT_ID,
    }
    token = generate_jwt(payload, PRIVATE_KEY)

    with pytest.raises(Exception, match="Missing required role: admin"):
        keycloak_auth.check_user_permissions(token, ["admin"])
