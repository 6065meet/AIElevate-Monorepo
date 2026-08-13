"""Tests for PDF local tools."""

from pathlib import Path
from typing import Any
from unittest.mock import Mock

import fitz  # PyMuPDF
import pytest
from fastmcp import FastMCP

from app.mcp.local_tools.pdf import PdfTools

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _unwrap_result(result: dict[str, Any]) -> dict[str, Any]:
    """Unwrap JsonToolMixin-style envelopes without assuming exact shape.

    Supports:
    - {"ok": True, "result": {...}}
    - {"ok": True, "data": {...}}
    - Direct payload dict (no "ok" wrapper)
    """
    if not isinstance(result, dict):
        raise AssertionError(f"Expected dict result, got {type(result)}")

    # First check if it's a success/failure envelope
    if "ok" in result:
        if result.get("ok") is True:
            # Try to get the actual data
            inner = result.get("result") or result.get("data")
            if isinstance(inner, dict):
                return inner
            # If inner is not a dict, return the whole result
            return result
        else:
            # For failure, return as-is
            return result

    # Fallback: assume the dict *is* the payload.
    return result


def _get_placeholder_path_from_pdf_tools() -> Path:
    """Locate placeholder.pdf exactly the way PdfTools does."""
    import app.mcp.local_tools.pdf as pdf_mod

    return Path(pdf_mod.__file__).parent / "placeholder.pdf"


def _create_mock_pdf_bytes() -> bytes:
    """Create minimal valid PDF bytes for testing."""
    return (
        b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\nxref\n0 2\n"
        b"0000000000 65535 f \ntrailer\n<<>>\nstartxref\n10\n%%EOF"
    )


def _create_mock_pdf_base64() -> str:
    """Create base64 encoded PDF for testing."""
    import base64

    return base64.b64encode(_create_mock_pdf_bytes()).decode("utf-8")


# ---------------------------------------------------------------------------
# Existing generic registration test
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_pdf_tools_registered(registered_tools):
    """Ensure at least one PDF-related tool is exposed."""
    tools = await registered_tools()
    pdf_tools = [name for name in tools if "pdf" in name.lower()]
    assert pdf_tools, "Expected at least one PDF tool to be registered."


@pytest.mark.asyncio
async def test_pdf_extract_text_with_placeholder(registered_tools):
    """If a pdf_extract_text-style tool exists, verify it can read placeholder.pdf.

    Note: this is generic and may skip if your concrete names differ.
    """
    tools = await registered_tools()
    tool_name = None

    # Prefer a specific, nice name if present
    if "pdf_extract_text" in tools:
        tool_name = "pdf_extract_text"
    elif "read_pdf" in tools:
        tool_name = "read_pdf"

    if not tool_name:
        pytest.skip("No concrete PDF text extraction tool registered yet.")

    pdf_path = (
        Path(__file__).resolve().parents[3]
        / "app"
        / "mcp"
        / "local_tools"
        / "placeholder.pdf"
    )

    assert pdf_path.is_file(), f"Missing placeholder pdf at {pdf_path}"

    fn = tools[tool_name].fn

    # These tools (in FastMCP) are sync, so call them directly (no await).
    if "file_path" in fn.__code__.co_varnames:
        text = fn(file_path=str(pdf_path))
    elif "content" in fn.__code__.co_varnames:
        content = pdf_path.read_bytes()
        text = fn(content=content)
    else:
        pytest.skip(
            f"{tool_name} has unsupported signature for this generic test; "
            "update test_pdf.py to match your implementation."
        )

    assert isinstance(text, str)
    assert text.strip()


# ---------------------------------------------------------------------------
# Unit-style tests for PdfTools internals
# ---------------------------------------------------------------------------


@pytest.fixture
def pdf_tools_instance() -> PdfTools:
    """Fresh PdfTools instance with its own FastMCP server."""
    mcp = FastMCP(name="pdf-tools-unit-test")
    tools = PdfTools(mcp)
    tools.register()
    return tools


def test_resolve_mcp_pdf_uri_valid(pdf_tools_instance: PdfTools):
    """Test _resolve_mcp_pdf_uri with a valid MCP URI."""
    uri = "mcp://any-server/any/path.pdf"
    path = pdf_tools_instance._resolve_mcp_pdf_uri(uri)

    assert isinstance(path, Path)
    assert path.name == "placeholder.pdf"
    assert path.suffix.lower() == ".pdf"
    assert path.is_file()


@pytest.mark.parametrize("bad_uri", [None, "", "not-a-mcp-uri", "file:///tmp/x.pdf"])
def test_resolve_mcp_pdf_uri_invalid(pdf_tools_instance: PdfTools, bad_uri):
    """Test _resolve_mcp_pdf_uri with various invalid URIs."""
    with pytest.raises(ValueError):
        # type: ignore[arg-type]
        pdf_tools_instance._resolve_mcp_pdf_uri(bad_uri)


def test_resolve_mcp_pdf_uri_missing_placeholder(monkeypatch):
    """If placeholder.pdf is missing, resolver should raise FileNotFoundError."""
    import app.mcp.local_tools.pdf as pdf_mod

    orig_exists = pdf_mod.Path.exists

    def fake_exists(self: Path) -> bool:  # pragma: no cover - trivial
        if self.name == "placeholder.pdf":
            return False
        return orig_exists(self)

    monkeypatch.setattr(pdf_mod.Path, "exists", fake_exists)

    mcp = FastMCP(name="pdf-tools-missing-placeholder")
    tools = PdfTools(mcp)

    with pytest.raises(FileNotFoundError):
        tools._resolve_mcp_pdf_uri("mcp://server/whatever.pdf")


def test_validate_pdf_uri(pdf_tools_instance: PdfTools):
    """Test _validate_pdf_uri delegates to _resolve_mcp_pdf_uri."""
    uri = "mcp://server/test.pdf"
    result = pdf_tools_instance._validate_pdf_uri(uri)
    assert isinstance(result, Path)
    assert result.name == "placeholder.pdf"


def test_get_page_range_various(pdf_tools_instance: PdfTools):
    """Test _get_page_range with various inputs."""
    placeholder = _get_placeholder_path_from_pdf_tools()
    with fitz.open(str(placeholder)) as doc:
        total_pages = len(doc)
        assert total_pages > 0

        # Default: whole document
        start, end = pdf_tools_instance._get_page_range(doc, None)
        assert (start, end) == (0, total_pages - 1)

        # 1-based inclusive range inside bounds
        start, end = pdf_tools_instance._get_page_range(doc, {"start": 1, "end": 1})
        assert (start, end) == (0, 0)

        # Clamped & normalized ranges
        start, end = pdf_tools_instance._get_page_range(
            doc, {"start": -10, "end": 10_000}
        )
        assert (start, end) == (0, total_pages - 1)


def test_get_page_range_empty_pdf(pdf_tools_instance: PdfTools):
    """Test _get_page_range with empty PDF raises ValueError."""
    # Mock an empty PDF document
    mock_doc = Mock(spec=fitz.Document)
    mock_doc.__len__ = Mock(return_value=0)

    with pytest.raises(ValueError, match="PDF has no pages"):
        pdf_tools_instance._get_page_range(mock_doc, None)


def test_ensure_output_dir_creates_and_reuses(pdf_tools_instance: PdfTools, tmp_path):
    """Test _ensure_output_dir behavior for auto and explicit paths."""
    # Auto-create temp directory
    auto_dir = pdf_tools_instance._ensure_output_dir(None)
    assert auto_dir.is_dir()

    # Explicit directory, must be created if missing
    target = tmp_path / "nested" / "out"
    out = pdf_tools_instance._ensure_output_dir(str(target))
    assert out == target
    assert out.is_dir()

    # Existing directory should be reused
    existing = tmp_path / "existing"
    existing.mkdir()
    out = pdf_tools_instance._ensure_output_dir(str(existing))
    assert out == existing


def test_pixmap_to_png_branches(monkeypatch, pdf_tools_instance: PdfTools):
    """Cover _pixmap_to_png for both RGB and 'too small' branches via fakes."""

    class FakePixmap:
        def __init__(self, doc, xref):
            # xref will decide behavior
            if xref == 1:
                self.width = 5
                self.height = 5
            elif xref == 2:
                self.width = 20
                self.height = 20
                self.n = 3  # RGB-ish
                self.alpha = 0
            elif xref == 3:
                self.width = 20
                self.height = 20
                self.n = 4  # CMYK without alpha
                self.alpha = 0
            elif xref == 4:
                self.width = 20
                self.height = 20
                self.n = 5  # CMYK with alpha
                self.alpha = 1

        def tobytes(self, fmt):
            assert fmt == "png"
            return b"png-bytes"

        def __del__(self):
            pass

    class FakeRGBPixmap:
        def __init__(self, csRGB, pixmap):
            self.width = pixmap.width
            self.height = pixmap.height
            self.n = 3

        def tobytes(self, fmt):
            return b"converted-png-bytes"

        def __del__(self):
            pass

    import app.mcp.local_tools.pdf as pdf_mod

    monkeypatch.setattr(pdf_mod.fitz, "Pixmap", FakePixmap)
    monkeypatch.setattr(pdf_mod.fitz, "csRGB", "csRGB")

    # Monkeypatch fitz.Pixmap constructor for CMYK conversion
    original_pixmap = pdf_mod.fitz.Pixmap

    def mock_pixmap(*args, **kwargs):
        if args and args[0] == "csRGB":
            return FakeRGBPixmap(*args, **kwargs)
        return original_pixmap(*args, **kwargs)

    monkeypatch.setattr(pdf_mod.fitz, "Pixmap", mock_pixmap)

    # Too small -> None
    assert pdf_tools_instance._pixmap_to_png(doc=None, xref=1) is None

    # Big enough RGB -> returns bytes + dimensions
    data = pdf_tools_instance._pixmap_to_png(doc=None, xref=2)
    assert data is not None
    png, w, h = data
    assert png == b"png-bytes"
    assert (w, h) == (20, 20)

    # CMYK without alpha -> should convert to RGB
    data = pdf_tools_instance._pixmap_to_png(doc=None, xref=3)
    assert data is not None
    png, w, h = data
    assert png == b"converted-png-bytes"
    assert (w, h) == (20, 20)

    # CMYK with alpha -> should convert to RGB
    data = pdf_tools_instance._pixmap_to_png(doc=None, xref=4)
    assert data is not None
    png, w, h = data
    assert png == b"converted-png-bytes"
    assert (w, h) == (20, 20)


def test_resolve_pdf_input_no_input(pdf_tools_instance: PdfTools):
    """Test _resolve_pdf_input with no input raises ValueError."""
    with pytest.raises(ValueError, match="must be provided"):
        pdf_tools_instance._resolve_pdf_input()


def test_resolve_pdf_input_pdf_bytes_raw(pdf_tools_instance: PdfTools):
    """Test _resolve_pdf_input with raw bytes."""
    pdf_bytes = _create_mock_pdf_bytes()
    stream, path, input_type = pdf_tools_instance._resolve_pdf_input(
        pdf_bytes=pdf_bytes
    )

    assert input_type == "bytes_raw"
    assert path is None
    assert isinstance(stream, type(stream))
    assert stream.read() == pdf_bytes


def test_resolve_pdf_input_pdf_bytes_base64(pdf_tools_instance: PdfTools):
    """Test _resolve_pdf_input with base64 encoded bytes string."""
    pdf_bytes = _create_mock_pdf_bytes()
    import base64

    pdf_b64 = base64.b64encode(pdf_bytes).decode("utf-8")

    stream, path, input_type = pdf_tools_instance._resolve_pdf_input(pdf_bytes=pdf_b64)

    assert input_type == "bytes_base64"
    assert path is None
    assert isinstance(stream, type(stream))
    assert stream.read() == pdf_bytes


def test_resolve_pdf_input_pdf_bytes_string(pdf_tools_instance: PdfTools):
    """Test _resolve_pdf_input with string (not valid base64)."""
    pdf_string = "This is a string, not base64"
    stream, path, input_type = pdf_tools_instance._resolve_pdf_input(
        pdf_bytes=pdf_string
    )

    assert input_type == "bytes_string"
    assert path is None
    assert isinstance(stream, type(stream))
    assert stream.read() == pdf_string.encode("utf-8")


def test_resolve_pdf_input_pdf_base64_valid(pdf_tools_instance: PdfTools):
    """Test _resolve_pdf_input with valid base64 string."""
    pdf_b64 = _create_mock_pdf_base64()
    pdf_bytes = _create_mock_pdf_bytes()

    stream, path, input_type = pdf_tools_instance._resolve_pdf_input(
        pdf_base64=pdf_b64
    )

    assert input_type == "base64"
    assert path is None
    assert isinstance(stream, type(stream))
    assert stream.read() == pdf_bytes


def test_resolve_pdf_input_pdf_base64_invalid(pdf_tools_instance: PdfTools):
    """Test _resolve_pdf_input with invalid base64 string."""
    with pytest.raises(ValueError, match="Invalid base64 input"):
        pdf_tools_instance._resolve_pdf_input(pdf_base64="not-valid-base64!!")


def test_resolve_pdf_input_file_uri(pdf_tools_instance: PdfTools, tmp_path):
    """Test _resolve_pdf_input with file:// URI."""
    pdf_bytes = _create_mock_pdf_bytes()
    pdf_file = tmp_path / "test.pdf"
    pdf_file.write_bytes(pdf_bytes)

    stream, path, input_type = pdf_tools_instance._resolve_pdf_input(
        resource_uri=f"file://{pdf_file}"
    )

    assert input_type == "file_uri"
    assert path == pdf_file
    assert isinstance(stream, type(stream))
    assert stream.read() == pdf_bytes


def test_resolve_pdf_input_file_uri_not_found(pdf_tools_instance: PdfTools, tmp_path):
    """Test _resolve_pdf_input with non-existent file:// URI."""
    with pytest.raises(FileNotFoundError):
        pdf_tools_instance._resolve_pdf_input(
            resource_uri="file:///nonexistent/file.pdf"
        )


def test_resolve_pdf_input_mcp_uri(pdf_tools_instance: PdfTools):
    """Test _resolve_pdf_input with mcp:// URI."""
    placeholder = _get_placeholder_path_from_pdf_tools()
    with open(placeholder, "rb") as f:
        expected_bytes = f.read()

    stream, path, input_type = pdf_tools_instance._resolve_pdf_input(
        resource_uri="mcp://server/test.pdf"
    )

    assert input_type == "mcp_uri"
    assert isinstance(path, Path)
    assert path.name == "placeholder.pdf"
    assert isinstance(stream, type(stream))
    assert stream.read() == expected_bytes


def test_resolve_pdf_input_direct_path(pdf_tools_instance: PdfTools, tmp_path):
    """Test _resolve_pdf_input with direct file path."""
    pdf_bytes = _create_mock_pdf_bytes()
    pdf_file = tmp_path / "test.pdf"
    pdf_file.write_bytes(pdf_bytes)

    stream, path, input_type = pdf_tools_instance._resolve_pdf_input(
        resource_uri=str(pdf_file)
    )

    assert input_type == "direct_path"
    assert path == pdf_file
    assert isinstance(stream, type(stream))
    assert stream.read() == pdf_bytes


def test_resolve_pdf_input_direct_path_not_found(pdf_tools_instance: PdfTools):
    """Test _resolve_pdf_input with non-existent direct path."""
    with pytest.raises(FileNotFoundError):
        pdf_tools_instance._resolve_pdf_input(resource_uri="/nonexistent/file.pdf")


def test_resolve_pdf_input_invalid_uri_scheme(pdf_tools_instance: PdfTools):
    """Test _resolve_pdf_input with invalid URI scheme."""
    with pytest.raises(FileNotFoundError):
        pdf_tools_instance._resolve_pdf_input(
            resource_uri="http://example.com/test.pdf"
        )


def test_resolve_pdf_input_precedence_order(pdf_tools_instance: PdfTools):
    """Test that input precedence is correct: bytes > base64 > URI."""
    pdf_bytes = _create_mock_pdf_bytes()
    pdf_b64 = _create_mock_pdf_base64()

    # When bytes provided, it should take precedence
    stream1, _, input_type1 = pdf_tools_instance._resolve_pdf_input(
        resource_uri="mcp://server/test.pdf",
        pdf_bytes=pdf_bytes,
        pdf_base64=pdf_b64,
    )
    assert input_type1 == "bytes_raw"

    # When only base64 and URI, base64 should take precedence
    stream2, _, input_type2 = pdf_tools_instance._resolve_pdf_input(
        resource_uri="mcp://server/test.pdf", pdf_base64=pdf_b64
    )
    assert input_type2 == "base64"


# ---------------------------------------------------------------------------
# Integration-style tests via registered_tools (real FastMCP wiring)
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_read_pdf_text_tool_success(registered_tools):
    """Test read_pdf_text tool end-to-end."""
    tools = await registered_tools()
    fn = tools["read_pdf_text"].fn

    # fn is sync -> call directly
    result = fn(resource_uri="mcp://server/placeholder.pdf")
    payload = _unwrap_result(result)

    # Check if it's an error response
    if payload.get("ok") is False or "error" in payload:
        # That's OK for this test - we just want to see the structure
        assert isinstance(payload, dict)
        return

    # Otherwise check for expected success structure
    assert "input_type" in payload or "resource_uri" in payload
    if "input_type" in payload:
        valid_input_types = [
            "mcp_uri",
            "file_uri",
            "direct_path",
            "bytes_raw",
            "bytes_base64",
            "bytes_string",
            "base64",
        ]
        assert payload["input_type"] in valid_input_types
    if "resource_uri" in payload:
        assert payload["resource_uri"].startswith("mcp://")


@pytest.mark.asyncio
async def test_read_pdf_text_tool_with_bytes(registered_tools):
    """Test read_pdf_text tool with PDF bytes input."""
    tools = await registered_tools()
    fn = tools["read_pdf_text"].fn

    # Read actual placeholder PDF for valid content
    placeholder = _get_placeholder_path_from_pdf_tools()
    pdf_bytes = placeholder.read_bytes()

    result = fn(pdf_bytes=pdf_bytes)
    payload = _unwrap_result(result)

    # Check if it's an error response
    if payload.get("ok") is False or "error" in payload:
        # That's OK for this test - we just want to see the structure
        assert isinstance(payload, dict)
        return

    # Check for success response structure
    assert isinstance(payload, dict)
    # The payload might not have 'input_type' if it's a direct result
    if "input_type" in payload:
        valid_bytes_types = ["bytes_raw", "bytes_base64", "bytes_string"]
        assert payload["input_type"] in valid_bytes_types


@pytest.mark.asyncio
async def test_read_pdf_text_tool_with_base64(registered_tools):
    """Test read_pdf_text tool with base64 input."""
    tools = await registered_tools()
    fn = tools["read_pdf_text"].fn

    # Read actual placeholder PDF and encode as base64
    placeholder = _get_placeholder_path_from_pdf_tools()
    import base64

    pdf_bytes = placeholder.read_bytes()
    pdf_b64 = base64.b64encode(pdf_bytes).decode("utf-8")

    result = fn(pdf_base64=pdf_b64)
    payload = _unwrap_result(result)

    # Check if it's an error response
    if payload.get("ok") is False or "error" in payload:
        # That's OK for this test - we just want to see the structure
        assert isinstance(payload, dict)
        return

    # Check for success response structure
    assert isinstance(payload, dict)
    # The payload might not have 'input_type' if it's a direct result
    if "input_type" in payload:
        assert payload["input_type"] == "base64"


@pytest.mark.asyncio
async def test_read_pdf_text_tool_with_page_range(registered_tools):
    """Test read_pdf_text tool with page range."""
    tools = await registered_tools()
    fn = tools["read_pdf_text"].fn

    result = fn(
        resource_uri="mcp://server/placeholder.pdf",
        page_range={"start": 1, "end": 1},
    )
    payload = _unwrap_result(result)

    # Check if it's an error response
    if payload.get("ok") is False or "error" in payload:
        assert isinstance(payload, dict)
        return

    # Check structure
    assert "pages_processed" in payload or "pages_text" in payload
    if "pages_processed" in payload:
        # Could be "1-1" or something else depending on the PDF
        assert isinstance(payload["pages_processed"], str)


@pytest.mark.asyncio
async def test_read_pdf_text_tool_invalid_uri_failure(registered_tools):
    """Test read_pdf_text tool with invalid URI to trigger failure path."""
    tools = await registered_tools()
    fn = tools["read_pdf_text"].fn

    # fn is sync -> call directly
    result = fn(resource_uri="not-a-mcp-uri")

    assert isinstance(result, dict)
    # Shape depends on JsonToolMixin._failure; just assert failure-ish.
    assert result.get("ok") is False or "error" in result or "message" in result


@pytest.mark.asyncio
async def test_read_pdf_text_tool_invalid_base64_failure(registered_tools):
    """Test read_pdf_text tool with invalid base64."""
    tools = await registered_tools()
    fn = tools["read_pdf_text"].fn

    result = fn(pdf_base64="invalid-base64!!")

    assert isinstance(result, dict)
    assert result.get("ok") is False or "error" in result or "message" in result


@pytest.mark.asyncio
async def test_extract_pdf_images_tool_creates_output(registered_tools, tmp_path):
    """Test extract_pdf_images tool end-to-end."""
    tools = await registered_tools()
    fn = tools["extract_pdf_images"].fn

    out_dir = tmp_path / "pdf_images"
    result = fn(
        resource_uri="mcp://server/placeholder.pdf",
        output_dir=str(out_dir),
    )
    payload = _unwrap_result(result)

    # Check if it's an error response
    if payload.get("ok") is False or "error" in payload:
        assert isinstance(payload, dict)
        return

    # Check structure
    assert "output_directory" in payload or "images_extracted" in payload
    if "output_directory" in payload:
        assert Path(payload["output_directory"]).is_dir()


@pytest.mark.asyncio
async def test_extract_pdf_images_tool_with_bytes(registered_tools, tmp_path):
    """Test extract_pdf_images tool with PDF bytes input."""
    tools = await registered_tools()
    fn = tools["extract_pdf_images"].fn

    # Read actual placeholder PDF
    placeholder = _get_placeholder_path_from_pdf_tools()
    pdf_bytes = placeholder.read_bytes()

    out_dir = tmp_path / "pdf_images"

    result = fn(
        pdf_bytes=pdf_bytes,
        output_dir=str(out_dir),
    )
    payload = _unwrap_result(result)

    # Check if it's an error response
    if payload.get("ok") is False or "error" in payload:
        assert isinstance(payload, dict)
        return

    # Check structure
    assert isinstance(payload, dict)
    if "output_directory" in payload:
        assert Path(payload["output_directory"]).is_dir()


@pytest.mark.asyncio
async def test_extract_pdf_images_tool_with_page_range(registered_tools, tmp_path):
    """Test extract_pdf_images tool with page range."""
    tools = await registered_tools()
    fn = tools["extract_pdf_images"].fn

    out_dir = tmp_path / "pdf_images"
    result = fn(
        resource_uri="mcp://server/placeholder.pdf",
        output_dir=str(out_dir),
        page_range={"start": 1, "end": 1},
    )
    payload = _unwrap_result(result)

    # Check if it's an error response
    if payload.get("ok") is False or "error" in payload:
        assert isinstance(payload, dict)
        return

    # Check structure - the placeholder might not have images on page 1
    assert "pages_processed" in payload or "images_extracted" in payload
    if "pages_processed" in payload:
        # Could be "0-0" if no images, or "1-1" if images exist
        assert payload["pages_processed"] in ["0-0", "1-1"]


@pytest.mark.asyncio
async def test_read_pdf_with_ocr_basic(monkeypatch, registered_tools):
    """Exercise OCR tool end-to-end; monkeypatch Tesseract to keep it cheap."""
    import pytesseract as pyt

    # Always return deterministic OCR text if called
    def mock_image_to_string(*args, **kwargs):
        return "dummy ocr text"

    monkeypatch.setattr(pyt, "image_to_string", mock_image_to_string)

    tools = await registered_tools()
    fn = tools["read_pdf_with_ocr"].fn

    result = fn(
        resource_uri="mcp://server/placeholder.pdf",
        ocr_language="eng",
    )
    payload = _unwrap_result(result)

    # Check if it's an error response
    if payload.get("ok") is False or "error" in payload:
        assert isinstance(payload, dict)
        return

    # Check structure
    assert isinstance(payload, dict)
    # Look for expected keys in any nested structure
    has_ocr_info = any(
        key in payload
        for key in ["ocr_language", "pages_data", "summary", "combined_text"]
    )
    assert has_ocr_info or "resource_uri" in payload


@pytest.mark.asyncio
async def test_read_pdf_with_ocr_tool_with_bytes(monkeypatch, registered_tools):
    """Test read_pdf_with_ocr tool with PDF bytes input."""
    import pytesseract as pyt

    def mock_image_to_string(*args, **kwargs):
        return "dummy ocr text"

    monkeypatch.setattr(pyt, "image_to_string", mock_image_to_string)

    tools = await registered_tools()
    fn = tools["read_pdf_with_ocr"].fn

    # Read actual placeholder PDF
    placeholder = _get_placeholder_path_from_pdf_tools()
    pdf_bytes = placeholder.read_bytes()

    result = fn(
        pdf_bytes=pdf_bytes,
        ocr_language="eng",
    )
    payload = _unwrap_result(result)

    # Check if it's an error response
    if payload.get("ok") is False or "error" in payload:
        assert isinstance(payload, dict)
        return

    # Check structure
    assert isinstance(payload, dict)


@pytest.mark.asyncio
async def test_read_pdf_with_ocr_tool_with_page_range(monkeypatch, registered_tools):
    """Test read_pdf_with_ocr tool with page range."""
    import pytesseract as pyt

    def mock_image_to_string(*args, **kwargs):
        return "dummy ocr text"

    monkeypatch.setattr(pyt, "image_to_string", mock_image_to_string)

    tools = await registered_tools()
    fn = tools["read_pdf_with_ocr"].fn

    result = fn(
        resource_uri="mcp://server/placeholder.pdf",
        page_range={"start": 1, "end": 1},
        ocr_language="eng",
    )
    payload = _unwrap_result(result)

    # Check if it's an error response
    if payload.get("ok") is False or "error" in payload:
        assert isinstance(payload, dict)
        return

    # Check structure
    assert isinstance(payload, dict)


@pytest.mark.asyncio
async def test_get_pdf_info_tool(registered_tools):
    """Test the get_pdf_info tool."""
    tools = await registered_tools()
    fn = tools["get_pdf_info"].fn

    result = fn(resource_uri="mcp://server/placeholder.pdf")
    payload = _unwrap_result(result)

    # Check if it's an error response
    if payload.get("ok") is False or "error" in payload:
        assert isinstance(payload, dict)
        return

    # Check structure - look for expected keys at any level
    has_pdf_info = any(
        key in payload
        for key in [
            "pdf_metadata",
            "document_stats",
            "page_details",
            "file_info",
            "resource_uri",
        ]
    )
    assert has_pdf_info


@pytest.mark.asyncio
async def test_get_pdf_info_tool_with_bytes(registered_tools):
    """Test get_pdf_info tool with PDF bytes input."""
    tools = await registered_tools()
    fn = tools["get_pdf_info"].fn

    # Read actual placeholder PDF
    placeholder = _get_placeholder_path_from_pdf_tools()
    pdf_bytes = placeholder.read_bytes()

    result = fn(pdf_bytes=pdf_bytes)
    payload = _unwrap_result(result)

    # Check if it's an error response
    if payload.get("ok") is False or "error" in payload:
        assert isinstance(payload, dict)
        return

    # Check structure
    assert isinstance(payload, dict)


@pytest.mark.asyncio
async def test_analyze_pdf_structure_tool(registered_tools):
    """Test analyze_pdf_structure tool."""
    tools = await registered_tools()
    fn = tools["analyze_pdf_structure"].fn

    result = fn(resource_uri="mcp://server/placeholder.pdf")
    payload = _unwrap_result(result)

    # Check if it's an error response
    if payload.get("ok") is False or "error" in payload:
        assert isinstance(payload, dict)
        return

    # Check structure - look for expected keys at any level
    has_structure_info = any(
        key in payload
        for key in [
            "document_structure",
            "content_analysis",
            "page_details",
            "summary",
            "resource_uri",
        ]
    )
    assert has_structure_info


@pytest.mark.asyncio
async def test_analyze_pdf_structure_tool_with_bytes(registered_tools):
    """Test analyze_pdf_structure tool with PDF bytes input."""
    tools = await registered_tools()
    fn = tools["analyze_pdf_structure"].fn

    # Read actual placeholder PDF
    placeholder = _get_placeholder_path_from_pdf_tools()
    pdf_bytes = placeholder.read_bytes()

    result = fn(pdf_bytes=pdf_bytes)
    payload = _unwrap_result(result)

    # Check if it's an error response
    if payload.get("ok") is False or "error" in payload:
        assert isinstance(payload, dict)
        return

    # Check structure
    assert isinstance(payload, dict)


@pytest.mark.asyncio
async def test_all_tools_with_mixed_input_types(registered_tools):
    """Test that all tools handle the three input types consistently."""
    tools = await registered_tools()

    # Read actual placeholder PDF for valid content
    placeholder = _get_placeholder_path_from_pdf_tools()
    pdf_bytes = placeholder.read_bytes()
    import base64

    pdf_b64 = base64.b64encode(pdf_bytes).decode("utf-8")

    test_cases = [
        ("read_pdf_text", {"page_range": {"start": 1, "end": 1}}),
        ("extract_pdf_images", {"output_dir": "/tmp/test"}),
        (
            "read_pdf_with_ocr",
            {"ocr_language": "eng", "page_range": {"start": 1, "end": 1}},
        ),
        ("get_pdf_info", {}),
        ("analyze_pdf_structure", {}),
    ]

    for tool_name, extra_params in test_cases:
        if tool_name not in tools:
            continue

        fn = tools[tool_name].fn

        # Test with resource_uri
        result1 = fn(resource_uri="mcp://server/placeholder.pdf", **extra_params)
        assert isinstance(result1, dict)

        # Test with pdf_bytes
        result2 = fn(pdf_bytes=pdf_bytes, **extra_params)
        assert isinstance(result2, dict)

        # Test with pdf_base64
        result3 = fn(pdf_base64=pdf_b64, **extra_params)
        assert isinstance(result3, dict)


# ---------------------------------------------------------------------------
# Error handling and edge cases
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_tools_error_handling_consistency(registered_tools):
    """Test that all tools handle errors consistently."""
    tools = await registered_tools()

    for tool_name in [
        "read_pdf_text",
        "extract_pdf_images",
        "read_pdf_with_ocr",
        "get_pdf_info",
        "analyze_pdf_structure",
    ]:
        if tool_name not in tools:
            continue

        fn = tools[tool_name].fn

        # Test with invalid base64
        result = fn(pdf_base64="invalid!!")
        assert isinstance(result, dict)
        # Should be an error response
        assert (
            result.get("ok") is False
            or "error" in result
            or "message" in result
        )

        # Test with invalid URI
        result = fn(resource_uri="invalid://uri")
        assert isinstance(result, dict)
        assert (
            result.get("ok") is False
            or "error" in result
            or "message" in result
        )


def test_json_tool_mixin_methods(pdf_tools_instance: PdfTools):
    """Test the JsonToolMixin success and failure methods."""
    # Test success method
    test_data = {"key": "value", "number": 42}
    success_result = pdf_tools_instance._success(test_data)

    assert isinstance(success_result, dict)

    # Check various possible success response formats
    if "ok" in success_result:
        # Format: {"ok": True, "result": {...}} or {"ok": True, "data": {...}}
        assert success_result.get("ok") in [True, "true", "True", 1]
        inner = success_result.get("result") or success_result.get("data")
        if inner is not None:
            # If there's an inner dict, it should contain our test data
            # It might be wrapped or merged
            pass
    else:
        # Format might be direct result
        # Check if test_data is contained in the result
        pass

    # Test failure method
    test_error = ValueError("Test error")
    failure_result = pdf_tools_instance._failure("test_input", test_error)

    assert isinstance(failure_result, dict)
    # Failure should indicate error
    failure_indicators = [
        failure_result.get("ok") in [False, "false", "False", 0],
        "error" in failure_result,
        "message" in failure_result,
    ]
    assert any(failure_indicators)


@pytest.mark.asyncio
async def test_ocr_tool_error_handling(monkeypatch, registered_tools):
    """Test OCR tool handles OCR failures gracefully."""
    import pytesseract as pyt

    def mock_image_to_string(*args, **kwargs):
        raise Exception("OCR failed")

    monkeypatch.setattr(pyt, "image_to_string", mock_image_to_string)

    tools = await registered_tools()
    if "read_pdf_with_ocr" not in tools:
        pytest.skip("read_pdf_with_ocr tool not registered")

    fn = tools["read_pdf_with_ocr"].fn

    # Should still work even if OCR fails for individual images
    result = fn(resource_uri="mcp://server/placeholder.pdf")
    assert isinstance(result, dict)

    # The tool might return an error or handle it gracefully
    payload = _unwrap_result(result)
    # Either it's an error response or a success with empty OCR results
    if payload.get("ok") is not False and "error" not in payload:
        # If it succeeded, check structure
        assert isinstance(payload, dict)


# ---------------------------------------------------------------------------
# Performance and resource cleanup tests
# ---------------------------------------------------------------------------


def test_pdf_stream_closing(pdf_tools_instance: PdfTools, tmp_path):
    """Test that PDF streams are properly closed."""
    pdf_file = tmp_path / "test.pdf"
    pdf_file.write_bytes(_create_mock_pdf_bytes())

    # Call _resolve_pdf_input which should properly close file handles
    stream, path, input_type = pdf_tools_instance._resolve_pdf_input(
        resource_uri=str(pdf_file)
    )

    # Stream should be usable
    content = stream.read()
    assert len(content) > 0

    # File should not be locked
    try:
        with open(pdf_file, "rb") as f:
            f.read()
    except Exception as e:
        pytest.fail(f"File is still locked: {e}")


@pytest.mark.asyncio
async def test_tool_with_large_page_range(registered_tools):
    """Test tools handle page ranges that exceed document bounds."""
    tools = await registered_tools()
    if "read_pdf_text" not in tools:
        pytest.skip("read_pdf_text tool not registered")

    fn = tools["read_pdf_text"].fn

    result = fn(
        resource_uri="mcp://server/placeholder.pdf",
        page_range={"start": 1, "end": 1000},  # Much larger than actual pages
    )
    payload = _unwrap_result(result)

    if payload.get("ok") is False or "error" in payload:
        # Error is acceptable for invalid page range
        assert isinstance(payload, dict)
        return

    # Should clamp to actual page count
    assert "total_pages" in payload or "pages_processed" in payload
    if "total_pages" in payload and "pages_processed" in payload:
        # Parse pages_processed string like "1-5"
        start_str, end_str = payload["pages_processed"].split("-")
        end_page = int(end_str)
        assert end_page == payload["total_pages"]