import pytest

from library_ai_redis_client.codec import BytesCodec, CodecError, JsonCodec
from library_ai_redis_client.keys import KeyBuilder


def test_key_builder_namespace_version() -> None:
    """Validate key namespace and version formatting."""
    keys = KeyBuilder(prefix="claims")
    key = keys.ns("user_profile", version=2).key("123")
    assert key == "claims:user_profile:v2:123"


def test_key_builder_rejects_empty_parts() -> None:
    """Validate key builder rejects empty key segments."""
    keys = KeyBuilder(prefix="claims")
    with pytest.raises(ValueError):
        keys.join("ok", "  ")


def test_key_builder_rejects_empty_separator() -> None:
    """Validate key builder rejects empty separator configuration."""
    with pytest.raises(ValueError):
        KeyBuilder(separator="")


def test_key_builder_normalizes_double_separator() -> None:
    """Validate key builder rewrites duplicate separators consistently."""
    keys = KeyBuilder(prefix="claims::")
    key = keys.join("a::b", "c")
    assert key == "claims:a:b:c"


def test_key_builder_version_validation_branches() -> None:
    """Validate version normalization error and success paths."""
    keys = KeyBuilder(prefix="claims")
    with pytest.raises(ValueError):
        keys.normalize_version(0)
    with pytest.raises(ValueError):
        keys.normalize_version("")
    with pytest.raises(ValueError):
        keys.normalize_version("v")
    assert keys.normalize_version("V3") == "v3"
    assert keys.normalize_version("3") == "v3"


def test_bytes_codec_enforces_bytes() -> None:
    """Validate bytes codec rejects non-bytes input."""
    codec = BytesCodec()
    with pytest.raises(TypeError):
        codec.dumps("x")  # type: ignore[arg-type]


def test_bytes_codec_loads_bytes_like() -> None:
    """Validate bytes codec supports bytearray and memoryview loads."""
    codec = BytesCodec()
    assert codec.loads(bytearray(b"a")) == b"a"
    assert codec.loads(memoryview(b"b")) == b"b"


def test_bytes_codec_loads_rejects_invalid() -> None:
    """Validate bytes codec rejects invalid bytes-like values."""
    codec = BytesCodec()
    with pytest.raises(TypeError):
        codec.loads("bad")  # type: ignore[arg-type]


def test_json_codec_roundtrip() -> None:
    """Validate JSON codec round-trip behavior."""
    codec = JsonCodec()
    payload = codec.dumps({"a": 1})
    assert codec.loads(payload) == {"a": 1}


def test_json_codec_decode_error() -> None:
    """Validate JSON codec raises on invalid payloads."""
    codec = JsonCodec()
    with pytest.raises(CodecError):
        codec.loads(b"{not-json}")


def test_json_codec_serialize_error() -> None:
    """Validate JSON codec raises on unserializable objects."""
    codec = JsonCodec()
    with pytest.raises(CodecError):
        codec.dumps({"x": {1, 2}})


def test_json_codec_non_utf8_error() -> None:
    """Validate JSON codec raises on non-UTF8 bytes."""
    codec = JsonCodec()
    with pytest.raises(CodecError):
        codec.loads(b"\xff\xfe")
