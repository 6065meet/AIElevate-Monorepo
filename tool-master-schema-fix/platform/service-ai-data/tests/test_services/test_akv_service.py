# tests/services/test_akv_service.py
"""Tests for the generic AKVService class."""

import json
from types import SimpleNamespace
from typing import Any, cast
from unittest.mock import AsyncMock, Mock

import pytest

# We patch symbols on the module-under-test namespace to ensure the service
# uses our fakes (because it imports these names directly).
import app.services.akv_service as akv_mod  # noqa: E402
from app.services.akv_service import (  # Adjust path if needed
    AKVSerializationError,
    AKVService,
    AKVServiceError,
    LoadedSecret,
)


@pytest.fixture
def fake_secret(
    version="v1",
    value='{"host":"https://es","username":"u","password":"p"}',
    ctype="application/json",
):
    """Fixture: Fabricate a KeyVaultSecret-like object."""
    return SimpleNamespace(
        value=value,
        properties=SimpleNamespace(version=version, content_type=ctype),
    )


@pytest.fixture
def fake_client(monkeypatch):
    """Fixture: Patch SecretClient with a controllable fake."""
    client = Mock(name="SecretClient")
    monkeypatch.setattr(akv_mod, "SecretClient", Mock(return_value=client))
    return client


@pytest.fixture
def fake_default_cred_cls(monkeypatch):
    """Fixture: Patch DefaultAzureCredential to avoid touching real Azure."""
    cred = Mock(name="DefaultAzureCredential instance")
    cred_cls = Mock(name="DefaultAzureCredential", return_value=cred)
    monkeypatch.setattr(akv_mod, "DefaultAzureCredential", cred_cls)
    return cred_cls


@pytest.fixture
def fake_model():
    """Fixture: A simple Pydantic-v2-like facade used by get_json/set_json."""

    class _FakeModel:
        def __init__(self, **data):
            self.data = data

        @classmethod
        def model_validate(cls, payload):
            # Simulate pydantic v2 happy path
            if not isinstance(payload, dict) or "host" not in payload:
                raise ValueError("invalid")
            return cls(**payload)

        # For set_json when object instance is passed
        def model_dump_json(self):
            return json.dumps(self.data)

    return _FakeModel


def test_init_builds_vault_url_and_constructs_client(
    fake_client, fake_default_cred_cls
):
    """AKVService __init__ builds correct vault_url and constructs client+cred."""
    svc = AKVService(vault_name="override")
    # DefaultAzureCredential constructed
    fake_default_cred_cls.assert_called_once()
    # SecretClient constructed with the expected URL
    secret_client_ctor = cast(Mock, akv_mod.SecretClient)
    secret_client_ctor.assert_called_once()
    _, kwargs = secret_client_ctor.call_args
    assert kwargs["vault_url"] == "https://override.vault.azure.net/"
    assert "credential" in kwargs
    assert svc._client is fake_client  # noqa: SLF001


def test_get_secret_happy_path(fake_client, fake_secret):
    """get_secret returns a loaded secret on the happy path."""
    fake_client.get_secret.return_value = fake_secret
    svc = AKVService(vault_name="vault-example")
    loaded = svc.get_secret("elastic-config")
    assert isinstance(loaded, LoadedSecret)
    assert loaded.version == "v1"
    assert json.loads(loaded.value)["host"] == "https://es"


def test_get_secret_hits_key_vault_on_each_call(fake_client, fake_secret):
    """get_secret performs a provider read each time it is called."""
    fake_client.get_secret.return_value = fake_secret
    svc = AKVService(vault_name="vault-example")
    _ = svc.get_secret("elastic-config")
    _ = svc.get_secret("elastic-config")
    assert fake_client.get_secret.call_count == 2


def test_get_secret_not_found_returns_none(fake_client):
    """get_secret returns None if secret not found."""
    fake_client.get_secret.side_effect = akv_mod.ResourceNotFoundError("nope")
    svc = AKVService(vault_name="vault-example")
    assert svc.get_secret("elastic-config") is None


def test_get_secret_auth_error_translates(fake_client):
    """get_secret raises AKVServiceError on auth/HTTP error."""
    fake_client.get_secret.side_effect = akv_mod.ClientAuthenticationError("bad auth")
    svc = AKVService(vault_name="vault-example")
    with pytest.raises(AKVServiceError) as ex:
        svc.get_secret("elastic-config")
    assert "Failed to get secret 'elastic-config'." in str(ex.value)


def test_get_secret_http_error_translates(fake_client):
    """get_secret raises AKVServiceError on HTTP error."""
    fake_client.get_secret.side_effect = akv_mod.HttpResponseError("boom")
    svc = AKVService(vault_name="vault-example")
    with pytest.raises(AKVServiceError):
        svc.get_secret("elastic-config")


def test_get_json_happy_path_with_and_without_model(
    fake_client, fake_secret, fake_model
):
    """get_json returns (obj, version) for both dict and model cases."""
    fake_client.get_secret.return_value = fake_secret
    svc = AKVService(vault_name="vault-example")

    # Without model -> raw dict
    loaded = svc.get_json("elastic-config")
    assert loaded is not None
    obj, version = loaded
    assert isinstance(obj, dict)
    assert obj["username"] == "u"
    assert version == "v1"

    # With model -> instance of fake_model
    loaded_model = svc.get_json("elastic-config", model=fake_model)
    assert loaded_model is not None
    model_obj, version2 = loaded_model
    assert isinstance(model_obj, fake_model)
    assert cast(Any, model_obj).data["password"] == "p"
    assert version2 == "v1"


def test_get_json_invalid_json_raises(fake_client, fake_secret):
    """get_json raises AKVSerializationError on invalid JSON."""
    bad = fake_secret
    bad.value = "{not-json"
    fake_client.get_secret.return_value = bad
    svc = AKVService(vault_name="vault-example")
    with pytest.raises(AKVSerializationError) as ex:
        svc.get_json("elastic-config")
    assert "Secret 'elastic-config' is not valid JSON." in str(ex.value)


def test_get_json_invalid_model_raises(
    fake_client, fake_secret, fake_model, monkeypatch
):
    """get_json raises AKVSerializationError when model validation fails."""

    class BrokenModel(fake_model):  # type: ignore[misc, valid-type]
        @classmethod
        def model_validate(cls, payload):
            raise ValueError("nope")

    fake_client.get_secret.return_value = fake_secret
    svc = AKVService(vault_name="vault-example")
    with pytest.raises(AKVSerializationError) as ex:
        svc.get_json("elastic-config", model=BrokenModel)
    assert "Secret 'elastic-config' JSON could not be parsed into BrokenModel." in str(
        ex.value
    )


def test_set_secret_happy_path_returns_version(fake_client, fake_secret):
    """set_secret returns the created secret version on success."""
    fake_client.set_secret.return_value = fake_secret
    svc = AKVService(vault_name="vault-example")
    version = svc.set_secret(
        "elastic-config", "value-here", content_type="text/plain", tags={"k": "v"}
    )
    assert version == "v1"


def test_set_json_happy_path_sets_content_type_and_tags(
    fake_client, fake_secret, fake_model
):
    """set_json serializes via model_dump_json and forwards content_type/tags."""
    fake_client.set_secret.return_value = fake_secret
    svc = AKVService(vault_name="vault-example")
    model_instance = fake_model.model_validate(
        {"host": "h", "username": "u", "password": "p"}
    )
    version = svc.set_json(
        "elastic-config", model_instance, tags={"model": "ElasticConfig"}
    )
    assert version == "v1"
    # Ensure set_secret called with proper content_type and tags
    _, kwargs = fake_client.set_secret.call_args
    assert kwargs["name"] == "elastic-config"
    assert kwargs["content_type"] == "application/json"
    assert kwargs["tags"] == {"model": "ElasticConfig"}
    # value is JSON string
    json.loads(kwargs["value"])


def test_set_json_serialization_error_raises(fake_client, fake_model):
    """set_json raises AKVSerializationError on serialization error."""

    class BadDump(fake_model):  # type: ignore[misc, valid-type]
        def model_dump_json(self):  # noqa: D401 - tests
            raise RuntimeError("serialize oops")

    obj = BadDump.model_validate({"host": "h", "username": "u", "password": "p"})
    svc = AKVService(vault_name="vault-example")
    with pytest.raises(AKVSerializationError) as ex:
        svc.set_json("elastic-config", obj)
    assert "Unable to serialize object to JSON." in str(ex.value)


def test_set_secret_kv_error_translates(fake_client):
    """set_secret raises AKVServiceError on Key Vault error."""
    fake_client.set_secret.side_effect = akv_mod.HttpResponseError("boom")
    svc = AKVService(vault_name="vault-example")
    with pytest.raises(AKVServiceError) as ex:
        svc.set_secret("elastic-config", "x")
    assert "Failed to set secret 'elastic-config'." in str(ex.value)


def test_exists_true(fake_client, fake_secret):
    """Exists returns True if secret exists."""
    fake_client.get_secret.return_value = fake_secret
    svc = AKVService(vault_name="vault-example")
    assert svc.exists("elastic-config") is True


def test_exists_false(fake_client):
    """Exists returns False if secret not found."""
    fake_client.get_secret.side_effect = akv_mod.ResourceNotFoundError("nope")
    svc = AKVService(vault_name="vault-example")
    assert svc.exists("elastic-config") is False


def test_exists_error_translates(fake_client):
    """Test exists raises AKVServiceError on error."""
    fake_client.get_secret.side_effect = akv_mod.HttpResponseError("boom")
    svc = AKVService(vault_name="vault-example")
    with pytest.raises(AKVServiceError):
        svc.exists("elastic-config")


def test_delete_secret_happy_path(fake_client):
    """delete_secret triggers KV delete and waits for completion."""
    svc = AKVService(vault_name="vault-example")

    # stub begin_delete_secret().wait()
    delete_op = Mock()
    fake_client.begin_delete_secret.return_value = delete_op

    svc.delete_secret("elastic-config")

    fake_client.begin_delete_secret.assert_called_once_with("elastic-config")
    delete_op.wait.assert_called_once()


def test_init_with_explicit_credential(fake_client, fake_default_cred_cls):
    """If a credential is supplied, DefaultAzureCredential should NOT be constructed."""
    explicit = cast(akv_mod.DefaultAzureCredential, object())
    svc = AKVService(vault_name="myvault", credential=explicit)  # noqa: F841

    # DefaultAzureCredential should not be touched
    fake_default_cred_cls.assert_not_called()

    # SecretClient should be constructed with our explicit credential
    _, kwargs = cast(Mock, akv_mod.SecretClient).call_args
    assert kwargs["vault_url"] == "https://myvault.vault.azure.net/"
    assert kwargs["credential"] is explicit


def test_get_secret_value_none_and_no_content_type_is_normalized(fake_client):
    """When secret.value is None, return empty string."""
    secret = SimpleNamespace(
        value=None, properties=SimpleNamespace(version="vZ", content_type=None)
    )
    fake_client.get_secret.return_value = secret

    svc = AKVService(vault_name="v")
    loaded = svc.get_secret("k")
    assert loaded is not None
    assert loaded.value == ""  # normalized
    assert loaded.version == "vZ"
    assert loaded.content_type is None


@pytest.mark.asyncio
async def test_get_secret_async_happy_path(monkeypatch):
    """Async get_secret returns a loaded secret on the happy path."""
    async_client = AsyncMock()
    async_client.get_secret.return_value = SimpleNamespace(
        value="async-value",
        properties=SimpleNamespace(version="v-async", content_type="text/plain"),
    )
    monkeypatch.setattr(
        akv_mod,
        "AsyncDefaultAzureCredential",
        Mock(return_value=Mock()),
    )
    monkeypatch.setattr(akv_mod, "AsyncSecretClient", Mock(return_value=async_client))

    svc = AKVService(vault_name="vault-example")
    loaded = await svc.get_secret_async("k")
    assert loaded is not None
    assert loaded.version == "v-async"
    assert loaded.value == "async-value"


@pytest.mark.asyncio
async def test_get_secret_async_auth_error_translates(monkeypatch):
    """Async get_secret should map auth/http failures to AKVServiceError."""
    async_client = AsyncMock()
    async_client.get_secret.side_effect = akv_mod.HttpResponseError("boom")
    monkeypatch.setattr(
        akv_mod,
        "AsyncDefaultAzureCredential",
        Mock(return_value=Mock()),
    )
    monkeypatch.setattr(akv_mod, "AsyncSecretClient", Mock(return_value=async_client))

    svc = AKVService(vault_name="vault-example")
    with pytest.raises(AKVServiceError):
        await svc.get_secret_async("k")


@pytest.mark.asyncio
async def test_get_secret_async_not_found_returns_none(monkeypatch):
    """Async get_secret should return None for ResourceNotFoundError."""
    async_client = AsyncMock()
    async_client.get_secret.side_effect = akv_mod.ResourceNotFoundError("missing")
    monkeypatch.setattr(
        akv_mod,
        "AsyncDefaultAzureCredential",
        Mock(return_value=Mock()),
    )
    monkeypatch.setattr(akv_mod, "AsyncSecretClient", Mock(return_value=async_client))

    svc = AKVService(vault_name="vault-example")
    assert await svc.get_secret_async("k") is None


@pytest.mark.asyncio
async def test_set_exists_delete_async_and_aclose(monkeypatch):
    """Async set/exists/delete/aclose execute through async client."""
    poller = AsyncMock()
    async_client = AsyncMock()
    async_client.set_secret.return_value = SimpleNamespace(
        properties=SimpleNamespace(version="v2")
    )
    async_client.begin_delete_secret.return_value = poller

    async_cred = AsyncMock()
    monkeypatch.setattr(
        akv_mod,
        "AsyncDefaultAzureCredential",
        Mock(return_value=async_cred),
    )
    monkeypatch.setattr(akv_mod, "AsyncSecretClient", Mock(return_value=async_client))

    svc = AKVService(vault_name="vault-example")
    version = await svc.set_secret_async("k", "v")
    assert version == "v2"
    assert await svc.exists_async("k") is True
    await svc.delete_secret_async("k")
    await svc.aclose()

    poller.wait.assert_awaited_once()
    async_client.close.assert_awaited_once()
    async_cred.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_set_secret_async_error_translates(monkeypatch):
    """Async set_secret should map auth/http failures to AKVServiceError."""
    async_client = AsyncMock()
    async_client.set_secret.side_effect = akv_mod.ClientAuthenticationError("bad auth")
    monkeypatch.setattr(
        akv_mod,
        "AsyncDefaultAzureCredential",
        Mock(return_value=Mock()),
    )
    monkeypatch.setattr(akv_mod, "AsyncSecretClient", Mock(return_value=async_client))
    svc = AKVService(vault_name="vault-example")
    with pytest.raises(AKVServiceError):
        await svc.set_secret_async("k", "v")


def test_delete_secret_error_translates(fake_client):
    """Sync delete_secret should map auth/http failures to AKVServiceError."""
    fake_client.begin_delete_secret.side_effect = akv_mod.HttpResponseError("boom")
    svc = AKVService(vault_name="vault-example")
    with pytest.raises(AKVServiceError):
        svc.delete_secret("k")


@pytest.mark.asyncio
async def test_delete_secret_async_error_translates(monkeypatch):
    """Async delete_secret should map auth/http failures to AKVServiceError."""
    async_client = AsyncMock()
    async_client.begin_delete_secret.side_effect = akv_mod.HttpResponseError("boom")
    monkeypatch.setattr(
        akv_mod,
        "AsyncDefaultAzureCredential",
        Mock(return_value=Mock()),
    )
    monkeypatch.setattr(akv_mod, "AsyncSecretClient", Mock(return_value=async_client))
    svc = AKVService(vault_name="vault-example")
    with pytest.raises(AKVServiceError):
        await svc.delete_secret_async("k")


@pytest.mark.asyncio
async def test_delete_secret_async_not_found_returns_none(monkeypatch):
    """Async delete_secret should return silently for ResourceNotFoundError."""
    async_client = AsyncMock()
    async_client.begin_delete_secret.side_effect = akv_mod.ResourceNotFoundError(
        "missing"
    )
    monkeypatch.setattr(
        akv_mod,
        "AsyncDefaultAzureCredential",
        Mock(return_value=Mock()),
    )
    monkeypatch.setattr(akv_mod, "AsyncSecretClient", Mock(return_value=async_client))
    svc = AKVService(vault_name="vault-example")
    await svc.delete_secret_async("k")


@pytest.mark.asyncio
async def test_exists_async_error_translates(monkeypatch):
    """Async exists should map auth/http failures to AKVServiceError."""
    async_client = AsyncMock()
    async_client.get_secret.side_effect = akv_mod.HttpResponseError("boom")
    monkeypatch.setattr(
        akv_mod,
        "AsyncDefaultAzureCredential",
        Mock(return_value=Mock()),
    )
    monkeypatch.setattr(akv_mod, "AsyncSecretClient", Mock(return_value=async_client))
    svc = AKVService(vault_name="vault-example")
    with pytest.raises(AKVServiceError):
        await svc.exists_async("k")


@pytest.mark.asyncio
async def test_exists_async_not_found_returns_false(monkeypatch):
    """Async exists should return False for ResourceNotFoundError."""
    async_client = AsyncMock()
    async_client.get_secret.side_effect = akv_mod.ResourceNotFoundError("missing")
    monkeypatch.setattr(
        akv_mod,
        "AsyncDefaultAzureCredential",
        Mock(return_value=Mock()),
    )
    monkeypatch.setattr(akv_mod, "AsyncSecretClient", Mock(return_value=async_client))
    svc = AKVService(vault_name="vault-example")
    assert await svc.exists_async("k") is False


def test_get_json_returns_none_when_secret_missing(fake_client):
    """get_json should return None (not raise) when the secret is absent."""
    fake_client.get_secret.side_effect = akv_mod.ResourceNotFoundError("missing")
    svc = AKVService(vault_name="v")
    assert svc.get_json("nope") is None


def test_set_json_with_plain_dict_custom_content_type_and_tags(
    fake_client, fake_secret
):
    """set_json should serialize plain dicts and forward content_type/tags."""
    fake_client.set_secret.return_value = fake_secret
    svc = AKVService(vault_name="v")

    version = svc.set_json(
        "cfg",
        {"a": 1, "b": "x"},
        content_type="application/custom+json",
        tags={"env": "dev"},
    )
    assert version == "v1"

    _, kwargs = fake_client.set_secret.call_args
    assert kwargs["name"] == "cfg"
    assert kwargs["content_type"] == "application/custom+json"
    assert kwargs["tags"] == {"env": "dev"}
    # ensure value is JSON string of our dict
    assert json.loads(kwargs["value"]) == {"a": 1, "b": "x"}


def test_set_json_with_pydantic_v1_like_model_dump(fake_client, fake_secret):
    """If obj has model_dump (pydantic v1 style), it should be model dumped."""

    class V1Like:
        def __init__(self, data):
            self._data = data

        def model_dump(self):
            return self._data

    fake_client.set_secret.return_value = fake_secret
    svc = AKVService(vault_name="v")

    obj = V1Like({"x": 42, "y": "ok"})
    ver = svc.set_json("cfg", obj)
    assert ver == "v1"

    _, kwargs = fake_client.set_secret.call_args
    assert json.loads(kwargs["value"]) == {"x": 42, "y": "ok"}


def test_get_secret_always_fetches_and_set_secret_does_not_store_locally(
    fake_client, fake_secret
):
    """AKVService performs provider reads directly and has no local cache."""
    fake_client.get_secret.return_value = fake_secret
    svc = AKVService(vault_name="v")

    # get_secret twice -> two calls to Key Vault
    _ = svc.get_secret("k")
    _ = svc.get_secret("k")
    assert fake_client.get_secret.call_count == 2

    # set_secret still succeeds without maintaining local state.
    fake_client.set_secret.return_value = fake_secret
    _ = svc.set_secret("k", "v")


def test_delete_secret_not_found_swallowed(fake_client):
    """delete_secret should swallow ResourceNotFoundError."""
    svc = AKVService(vault_name="v")
    # deleting raises ResourceNotFoundError from begin_delete_secret
    fake_client.begin_delete_secret.side_effect = akv_mod.ResourceNotFoundError("gone")

    # no exception
    svc.delete_secret("to-del")


def test_exists_client_auth_error_translates(fake_client):
    """Test exists should wrap ClientAuthenticationError in AKVServiceError."""
    fake_client.get_secret.side_effect = akv_mod.ClientAuthenticationError("no auth")
    svc = AKVService(vault_name="v")
    with pytest.raises(AKVServiceError):
        svc.exists("k")


def test_set_secret_client_auth_error_translates(fake_client):
    """set_secret should wrap ClientAuthenticationError in AKVServiceError."""
    fake_client.set_secret.side_effect = akv_mod.ClientAuthenticationError("no auth")
    svc = AKVService(vault_name="v")
    with pytest.raises(AKVServiceError) as ex:
        svc.set_secret("k", "v")
    assert "Failed to set secret 'k'." in str(ex.value)
