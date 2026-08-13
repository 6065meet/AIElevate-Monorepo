"""Serialization codecs for Redis payloads."""

from __future__ import annotations

import json
from typing import Any, Protocol


class CodecError(Exception):
    """Serialization or deserialization failure."""


class Codec(Protocol):
    """Protocol for cache value codecs."""

    def dumps(self, value: Any) -> bytes:
        """Encode a Python value to bytes.

        Args:
            value: Value to encode.

        Returns:
            bytes: Encoded payload.

        """

    def loads(self, data: bytes) -> Any:
        """Decode bytes to a Python value.

        Args:
            data: Encoded payload.

        Returns:
            Any: Decoded value.

        """


class BytesCodec:
    """Identity codec for bytes payloads."""

    def dumps(self, value: Any) -> bytes:
        """Return bytes unchanged.

        Args:
            value: Value expected to be bytes.

        Returns:
            bytes: Original bytes payload.

        Raises:
            TypeError: If `value` is not bytes.

        """
        if not isinstance(value, bytes):
            raise TypeError("BytesCodec.dumps expects bytes")
        return value

    def loads(self, data: bytes) -> bytes:
        """Return bytes from bytes-like input.

        Args:
            data: Bytes-like payload.

        Returns:
            bytes: Normalized bytes payload.

        Raises:
            TypeError: If input is not bytes-like.

        """
        if isinstance(data, bytes):
            return data
        if isinstance(data, bytearray):
            return bytes(data)
        if isinstance(data, memoryview):
            return data.tobytes()
        raise TypeError("BytesCodec.loads expects bytes-like data")


class JsonCodec:
    """UTF-8 JSON codec for Redis payloads."""

    def dumps(self, value: Any) -> bytes:
        """Serialize a Python value to compact JSON bytes.

        Args:
            value: JSON-serializable Python value.

        Returns:
            bytes: UTF-8 encoded JSON payload.

        Raises:
            CodecError: If serialization fails.

        """
        try:
            payload = json.dumps(value, separators=(",", ":"), ensure_ascii=False)
        except Exception as exc:  # noqa: BLE001
            raise CodecError("JSON serialization failed") from exc
        return payload.encode("utf-8")

    def loads(self, data: bytes) -> Any:
        """Deserialize UTF-8 JSON bytes.

        Args:
            data: UTF-8 encoded JSON payload.

        Returns:
            Any: Decoded Python value.

        Raises:
            CodecError: If deserialization fails.

        """
        try:
            text = data.decode("utf-8")
            return json.loads(text)
        except Exception as exc:  # noqa: BLE001
            raise CodecError("JSON deserialization failed") from exc
