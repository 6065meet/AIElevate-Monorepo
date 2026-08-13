"""Tests for PDF local tools."""

from pathlib import Path
from typing import Any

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

    if "ok" in result:
        inner = result.get("result") or result.get("data")
        if isinstance(inner, dict):
            return inner

    # Fallback: assume the dict *is* the payload.
    return result


def _get_placeholder_path_from_pdf_tools() -> Path:
    """Locate placeholder.pdf exactly the way PdfTools does."""
    import app.mcp.local_tools.pdf as pdf_mod

    return Path(pdf_mod.__file__).parent / "placeholder.pdf"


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


def test_pixmap_to_png_branches(monkeypatch, pdf_tools_instance: PdfTools):
    """Cover _pixmap_to_png for both RGB and 'too small' branches via fakes."""

    class FakePixmap:
        def __init__(self, doc, xref):
            # xref will decide behavior
            if xref == 1:
                self.width = 5
                self.height = 5
            else:
                self.width = 20
                self.height = 20
            self.n = 3  # RGB-ish
            self.alpha = 0

        def tobytes(self, fmt):
            assert fmt == "png"
            return b"png-bytes"

    import app.mcp.local_tools.pdf as pdf_mod

    monkeypatch.setattr(pdf_mod.fitz, "Pixmap", FakePixmap)

    # Too small -> None
    assert pdf_tools_instance._pixmap_to_png(doc=None, xref=1) is None

    # Big enough -> returns bytes + dimensions
    data = pdf_tools_instance._pixmap_to_png(doc=None, xref=2)
    assert data is not None
    png, w, h = data
    assert png == b"png-bytes"
    assert (w, h) == (20, 20)


# ---------------------------------------------------------------------------
# Integration-style tests via registered_tools (real FastMCP wiring)
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_read_pdf_text_tool_success(registered_tools):
    """Test read_pdf_text tool end-to-end."""
    tools = await registered_tools()
    fn = tools["read_pdf_text"].fn

    # fn is sync -> call directly
    raw = fn(resource_uri="mcp://server/placeholder.pdf")
    payload = _unwrap_result(raw)

    assert payload["resource_uri"].startswith("mcp://")
    assert payload["resolved_path"].endswith("placeholder.pdf")
    assert payload["total_pages"] >= 1
    assert isinstance(payload["combined_text"], str)
    assert "total_word_count" in payload
    assert "pages_text" in payload


@pytest.mark.asyncio
async def test_read_pdf_text_tool_invalid_uri_failure(registered_tools):
    """Test read_pdf_text tool with invalid URI to trigger failure path."""
    tools = await registered_tools()
    fn = tools["read_pdf_text"].fn

    # fn is sync -> call directly
    result = fn(resource_uri="not-a-mcp-uri")

    assert isinstance(result, dict)
    # Shape depends on JsonToolMixin._failure; just assert failure-ish.
    assert result.get("ok") is False or "error" in result


@pytest.mark.asyncio
async def test_extract_pdf_images_tool_creates_output(registered_tools, tmp_path):
    """Test extract_pdf_images tool end-to-end."""
    tools = await registered_tools()
    fn = tools["extract_pdf_images"].fn

    out_dir = tmp_path / "pdf_images"
    raw = fn(
        resource_uri="mcp://server/placeholder.pdf",
        output_dir=str(out_dir),
    )
    payload = _unwrap_result(raw)

    assert Path(payload["output_directory"]).is_dir()
    assert payload["resource_uri"].startswith("mcp://")
    assert "images_extracted" in payload
    assert "images" in payload
    assert "pages_processed" in payload


@pytest.mark.asyncio
async def test_read_pdf_with_ocr_basic(monkeypatch, registered_tools):
    """Exercise OCR tool end-to-end; monkeypatch Tesseract to keep it cheap."""
    import pytesseract as pyt

    # Always return deterministic OCR text if called
    monkeypatch.setattr(
        pyt,
        "image_to_string",
        lambda *a, **k: "dummy ocr text",
    )

    tools = await registered_tools()
    fn = tools["read_pdf_with_ocr"].fn

    raw = fn(
        resource_uri="mcp://server/placeholder.pdf",
        ocr_language="eng",
    )
    payload = _unwrap_result(raw)

    assert payload["resource_uri"].startswith("mcp://")
    assert payload["ocr_language"] == "eng"
    assert "pages_data" in payload
    assert "summary" in payload
    assert "combined_text" in payload
    assert "combined_ocr_text" in payload
    assert "all_text_combined" in payload


@pytest.mark.asyncio
async def test_get_pdf_info_tool(registered_tools):
    """Test the get_pdf_info tool."""
    tools = await registered_tools()
    fn = tools["get_pdf_info"].fn

    raw = fn(resource_uri="mcp://server/placeholder.pdf")
    payload = _unwrap_result(raw)

    assert payload["resource_uri"].startswith("mcp://")
    assert payload["resolved_path"].endswith("placeholder.pdf")

    file_info = payload["file_info"]
    assert file_info["size_bytes"] > 0
    assert file_info["size_mb"] >= 0

    meta = payload["pdf_metadata"]
    assert "title" in meta

    stats = payload["document_stats"]
    assert stats["total_pages"] >= 1
    assert "pages_with_text" in stats
    assert "pages_with_images" in stats

    assert isinstance(payload["page_details"], list)
    assert payload["page_details"]
    assert "page_number" in payload["page_details"][0]


@pytest.mark.asyncio
async def test_analyze_pdf_structure_tool(registered_tools):
    """Test analyze_pdf_structure tool."""
    tools = await registered_tools()
    fn = tools["analyze_pdf_structure"].fn

    raw = fn(resource_uri="mcp://server/placeholder.pdf")
    payload = _unwrap_result(raw)

    assert payload["resource_uri"].startswith("mcp://")
    assert payload["resolved_path"].endswith("placeholder.pdf")

    doc_struct = payload["document_structure"]
    assert doc_struct["total_pages"] >= 1
    assert "pdf_version" in doc_struct

    content = payload["content_analysis"]
    assert "total_images" in content
    assert "total_text_blocks" in content

    page_details = payload["page_details"]
    assert page_details
    first = page_details[0]
    assert "page_number" in first
    assert "content_type" in first
    assert "dimensions" in first

    summary = payload["summary"]
    assert "content_distribution" in summary
    assert "avg_images_per_page" in summary
    assert "avg_text_blocks_per_page" in summary
