"""Tests for data transformer utilities."""

import json

from app.utils.data_transformers import DataTransformer


class TestDataTransformer:
    """Test cases for DataTransformer utility class."""

    def test_to_iso_utc_with_valid_timestamp(self):
        """Test _to_iso_utc with valid epoch timestamp."""
        # 2023-01-01 00:00:00 UTC
        timestamp = 1672531200
        result = DataTransformer.to_iso_utc(timestamp)
        assert result == "2023-01-01T00:00:00Z"

    def test_to_iso_utc_with_float_timestamp(self):
        """Test _to_iso_utc with float timestamp."""
        timestamp = 1672531200.123
        result = DataTransformer.to_iso_utc(timestamp)
        assert result == "2023-01-01T00:00:00.123000Z"

    def test_to_iso_utc_with_string_timestamp(self):
        """Test _to_iso_utc with string timestamp."""
        timestamp = "1672531200"
        result = DataTransformer.to_iso_utc(timestamp)
        assert result == "2023-01-01T00:00:00Z"

    def test_to_iso_utc_with_none(self):
        """Test _to_iso_utc with None."""
        result = DataTransformer.to_iso_utc(None)
        assert result is None

    def test_to_iso_utc_with_invalid_timestamp(self):
        """Test _to_iso_utc with invalid timestamp."""
        timestamp = "invalid"
        result = DataTransformer.to_iso_utc(timestamp)
        assert result is None

    def test_as_text_with_string(self):
        """Test _as_text with string input."""
        result = DataTransformer.as_text("hello")
        assert result == "hello"

    def test_as_text_with_none(self):
        """Test _as_text with None input."""
        result = DataTransformer.as_text(None)
        assert result is None

    def test_as_text_with_dict(self):
        """Test _as_text with dict input."""
        data = {"key": "value", "number": 123}
        result = DataTransformer.as_text(data)
        expected = json.dumps(data, ensure_ascii=False)
        assert result == expected

    def test_as_text_with_list(self):
        """Test _as_text with list input."""
        data = [1, 2, "three", {"nested": True}]
        result = DataTransformer.as_text(data)
        expected = json.dumps(data, ensure_ascii=False)
        assert result == expected

    def test_as_text_with_unicode(self):
        """Test _as_text with unicode characters."""
        data = {"message": "Hello 世界"}
        result = DataTransformer.as_text(data)
        expected = json.dumps(data, ensure_ascii=False)
        assert result == expected
        assert "世界" in result  # Ensure unicode is preserved

    def test_as_text_with_complex_object(self):
        """Test _as_text with complex nested object."""
        data = {
            "level1": {"level2": ["item1", "item2", {"level3": "deep"}]},
            "timestamp": 1672531200,
            "unicode": "测试",
        }
        result = DataTransformer.as_text(data)
        expected = json.dumps(data, ensure_ascii=False)
        assert result == expected

        # Verify the result can be parsed back
        parsed = json.loads(result)
        assert parsed == data
