"""PDF tools: text extraction, images, OCR, metadata, structure (MCP resource URIs)."""

import base64
import tempfile
from io import BytesIO
from pathlib import Path
from typing import Any

import fitz  # PyMuPDF
import pytesseract
from PIL import Image

from .base import BaseLocalToolSet, JsonToolMixin


class PdfTools(BaseLocalToolSet, JsonToolMixin):
    """Tools for interacting with PDFs referenced via MCP resource URIs."""

    # ---------- internal helpers ----------

    def _resolve_mcp_pdf_uri(self, resource_uri: str) -> Path:
        """Temporary MCP PDF resolver.

        For now, this ignores the provided MCP URI and always returns a
        project-local placeholder PDF. Once an MCP file server is available,
        this function should be updated to fetch/resolve the real file.

        Expected MCP URI format (future):
            mcp://<server>/<path/to/resource.pdf>
        """
        # Basic sanity check to avoid silently accepting completely invalid inputs.
        if not resource_uri or not isinstance(resource_uri, str):
            raise ValueError("resource_uri must be a non-empty string.")

        if not resource_uri.startswith("mcp://"):
            raise ValueError(
                f"Invalid MCP URI: {resource_uri!r}. Expected a URI starting with "
                "'mcp://'."
            )

        # Placeholder PDF path (must exist in your project).
        # Adjust as needed, e.g. Path(__file__).parent / "assets" / "placeholder.pdf"
        placeholder_path = Path(__file__).parent / "placeholder.pdf"

        if not placeholder_path.exists():
            raise FileNotFoundError(
                f"Placeholder PDF not found at: {placeholder_path}. "
                "Add a placeholder.pdf file to the project."
            )

        if placeholder_path.suffix.lower() != ".pdf":
            raise ValueError(f"Placeholder file is not a PDF: {placeholder_path}")

        return placeholder_path

    def _validate_pdf_uri(self, resource_uri: str) -> Path:
        """Validate an MCP resource URI and resolve it to a local PDF path.

        Currently delegates to `_resolve_mcp_pdf_uri`, which always returns
        the placeholder PDF.
        """
        return self._resolve_mcp_pdf_uri(resource_uri)

    def _resolve_pdf_input(
        self,
        resource_uri: str | None = None,
        pdf_bytes: str | bytes | None = None,
        pdf_base64: str | None = None,
    ) -> tuple[BytesIO, Path | None, str]:
        """Resolve PDF input from either URI, direct bytes, or base64 string.

        This method provides dual-input support:
        1. From resource URI (file:// or mcp:// protocols) - legacy support
        2. From raw PDF bytes
        3. From base64-encoded PDF string

        Returns:
            Tuple of (BytesIO stream, optional Path for URI, input_type)

        """
        inputs = [resource_uri, pdf_bytes, pdf_base64]
        input_count = sum(1 for x in inputs if x is not None)

        if input_count == 0:
            msg = "Either resource_uri, pdf_bytes, or pdf_base64 must be provided"
            raise ValueError(msg)

        if pdf_bytes is not None:
            if isinstance(pdf_bytes, str):
                try:
                    decoded_bytes = base64.b64decode(pdf_bytes)
                    return BytesIO(decoded_bytes), None, "bytes_base64"
                except Exception:
                    warning_msg = (
                        "pdf_bytes is a string but not valid base64 - "
                        "treating as UTF-8 string"
                    )
                    self.logger.warning(warning_msg)
                    return BytesIO(pdf_bytes.encode('utf-8')), None, "bytes_string"
            return BytesIO(pdf_bytes), None, "bytes_raw"

        if pdf_base64 is not None:
            try:
                decoded_bytes = base64.b64decode(pdf_base64)
                return BytesIO(decoded_bytes), None, "base64"
            except Exception as e:
                raise ValueError(f"Invalid base64 input: {e}") from e

        if resource_uri is not None:
            if resource_uri.startswith('file://'):
                file_path = Path(resource_uri[7:])
                if not file_path.exists():
                    raise FileNotFoundError(f"File not found: {file_path}")
                with open(file_path, 'rb') as f:
                    return BytesIO(f.read()), file_path, "file_uri"

            elif resource_uri.startswith('mcp://'):
                path = self._validate_pdf_uri(resource_uri)
                with open(path, 'rb') as f:
                    return BytesIO(f.read()), path, "mcp_uri"

            else:
                file_path = Path(resource_uri)
                if not file_path.exists():
                    raise FileNotFoundError(f"File not found: {resource_uri}")
                with open(file_path, 'rb') as f:
                    return BytesIO(f.read()), file_path, "direct_path"

        raise ValueError("No valid input provided")

    def _get_page_range(
        self,
        doc: fitz.Document,
        page_range: dict[str, int] | None = None,
    ) -> tuple[int, int]:
        total_pages = len(doc)
        if total_pages == 0:
            raise ValueError("PDF has no pages.")

        if not page_range:
            return 0, total_pages - 1

        start = page_range.get("start", 1) - 1
        end = page_range.get("end", total_pages) - 1

        start = max(0, min(start, total_pages - 1))
        end = max(start, min(end, total_pages - 1))
        return start, end

    def _ensure_output_dir(self, output_dir: str | None) -> Path:
        if output_dir is None:
            return Path(tempfile.mkdtemp(prefix="pdf_images_"))
        out = Path(output_dir)
        out.mkdir(parents=True, exist_ok=True)
        return out

    def _pixmap_to_png(
        self,
        doc: fitz.Document,
        xref: int,
        *,
        min_width: int = 10,
        min_height: int = 10,
    ) -> tuple[bytes, int, int] | None:
        pix = fitz.Pixmap(doc, xref)
        try:
            if pix.width < min_width or pix.height < min_height:
                return None

            # GRAY or RGB
            if pix.n - pix.alpha < 4:
                data = pix.tobytes("png")
            else:
                # CMYK -> RGB
                rgb = fitz.Pixmap(fitz.csRGB, pix)
                try:
                    data = rgb.tobytes("png")
                finally:
                    rgb = None

            return data, pix.width, pix.height
        finally:
            pix = None

    # ---------- registration ----------

    def register(self) -> None:
        """Register PDF tools into the FastMCP server."""
        self._register_read_pdf_text()
        self._register_extract_pdf_images()
        self._register_read_pdf_with_ocr()
        self._register_get_pdf_info()
        self._register_analyze_pdf_structure()

    # ---------- tools ----------

    def _register_read_pdf_text(self) -> None:
        mcp = self.mcp

        @mcp.tool(name="read_pdf_text")
        def read_pdf_text(
            resource_uri: str | None = None,
            pdf_bytes: str | bytes | None = None,
            pdf_base64: str | None = None,
            page_range: dict[str, int] | None = None,
        ) -> dict[str, Any]:
            """Extract text content from a PDF referenced by an MCP resource URI."""
            try:
                pdf_stream, resolved_path, input_type = self._resolve_pdf_input(
                    resource_uri, pdf_bytes, pdf_base64
                )

                with fitz.open(stream=pdf_stream, filetype="pdf") as doc:
                    start, end = self._get_page_range(doc, page_range)

                    pages_text: list[dict] = []
                    all_text_parts: list[str] = []

                    for page_num in range(start, end + 1):
                        page = doc[page_num]
                        text = (page.get_text() or "").replace("\x00", "")
                        pages_text.append(
                            {
                                "page_number": page_num + 1,
                                "text": text,
                                "word_count": len(text.split()),
                            }
                        )
                        all_text_parts.append(text)

                    combined_text = "\n".join(all_text_parts).strip()

                    result_data = {
                        "input_type": input_type,
                        "pages_processed": f"{start + 1}-{end + 1}",
                        "total_pages": len(doc),
                        "pages_text": pages_text,
                        "combined_text": combined_text,
                        "total_word_count": len(combined_text.split()),
                        "total_character_count": len(combined_text),
                    }

                    uri_types = ["mcp_uri", "file_uri", "direct_path"]
                    if input_type in uri_types and resource_uri:
                        result_data["resource_uri"] = resource_uri
                        if resolved_path:
                            result_data["resolved_path"] = str(resolved_path)

                    return self._success(result_data)
            except Exception as exc:
                if resource_uri and not (pdf_bytes or pdf_base64):
                    return self._failure(resource_uri, exc)
                elif pdf_bytes is not None:
                    return self._failure("pdf_bytes", exc)
                elif pdf_base64 is not None:
                    return self._failure("pdf_base64", exc)
                else:
                    return self._failure("unknown PDF input", exc)

    def _register_extract_pdf_images(self) -> None:
        mcp = self.mcp

        @mcp.tool(name="extract_pdf_images")
        def extract_pdf_images(
            resource_uri: str | None = None,
            pdf_bytes: str | bytes | None = None,
            pdf_base64: str | None = None,
            output_dir: str | None = None,
            page_range: dict[str, int] | None = None,
        ) -> dict[str, Any]:
            """Extract images from a PDF referenced by an MCP resource URI."""
            try:
                pdf_stream, resolved_path, input_type = self._resolve_pdf_input(
                    resource_uri, pdf_bytes, pdf_base64
                )

                out_dir = self._ensure_output_dir(output_dir)
                extracted: list[dict] = []

                with fitz.open(stream=pdf_stream, filetype="pdf") as doc:
                    start, end = self._get_page_range(doc, page_range)

                    for page_num in range(start, end + 1):
                        page = doc[page_num]
                        for idx, (xref, *_rest) in enumerate(page.get_images()):
                            try:
                                pix_data = self._pixmap_to_png(doc, xref)
                                if not pix_data:
                                    continue

                                img_bytes, width, height = pix_data
                                filename = f"page_{page_num + 1}_img_{idx + 1}.png"
                                img_path = out_dir / filename
                                img_path.write_bytes(img_bytes)

                                extracted.append(
                                    {
                                        "page_number": page_num + 1,
                                        "image_index": idx + 1,
                                        "filename": filename,
                                        "path": str(img_path),
                                        "width": width,
                                        "height": height,
                                        "size_bytes": len(img_bytes),
                                    }
                                )
                            except Exception as img_exc:
                                self.logger.warning(
                                    "Failed to extract image %s on page %s: %s",
                                    idx + 1,
                                    page_num + 1,
                                    img_exc,
                                )

                pages_processed = f"{start + 1}-{end + 1}" if extracted else "0-0"

                result_data = {
                    "input_type": input_type,
                    "output_directory": str(out_dir),
                    "pages_processed": pages_processed,
                    "images_extracted": len(extracted),
                    "images": extracted,
                }

                uri_types = ["mcp_uri", "file_uri", "direct_path"]
                if input_type in uri_types and resource_uri:
                    result_data["resource_uri"] = resource_uri
                    if resolved_path:
                        result_data["resolved_path"] = str(resolved_path)

                return self._success(result_data)
            except Exception as exc:
                if resource_uri and not (pdf_bytes or pdf_base64):
                    return self._failure(resource_uri, exc)
                elif pdf_bytes is not None:
                    return self._failure("pdf_bytes", exc)
                elif pdf_base64 is not None:
                    return self._failure("pdf_base64", exc)
                else:
                    return self._failure("unknown PDF input", exc)

    def _register_read_pdf_with_ocr(self) -> None:
        mcp = self.mcp

        @mcp.tool(name="read_pdf_with_ocr")
        def read_pdf_with_ocr(
            resource_uri: str | None = None,
            pdf_bytes: str | bytes | None = None,
            pdf_base64: str | None = None,
            page_range: dict[str, int] | None = None,
            ocr_language: str = "eng",
        ) -> dict[str, Any]:
            """Extract text (including OCR on images) from a PDF referenced ."""
            try:
                pdf_stream, resolved_path, input_type = self._resolve_pdf_input(
                    resource_uri, pdf_bytes, pdf_base64
                )

                with fitz.open(stream=pdf_stream, filetype="pdf") as doc:
                    start, end = self._get_page_range(doc, page_range)

                    pages_data: list[dict] = []
                    total_text_parts: list[str] = []
                    total_ocr_parts: list[str] = []
                    images_processed = 0

                    for page_num in range(start, end + 1):
                        page = doc[page_num]

                        page_text = (page.get_text() or "").replace("\x00", "")

                        image_texts: list[dict] = []
                        for idx, (xref, *_rest) in enumerate(page.get_images()):
                            try:
                                pix_data = self._pixmap_to_png(
                                    doc,
                                    xref,
                                    min_width=50,
                                    min_height=50,
                                )
                                if not pix_data:
                                    continue

                                img_bytes, _, _ = pix_data
                                with Image.open(BytesIO(img_bytes)) as pil_img:
                                    ocr_text = pytesseract.image_to_string(
                                        pil_img,
                                        lang=ocr_language,
                                        config="--psm 6",
                                    ).strip()

                                if ocr_text:
                                    confidence = "high" if len(ocr_text) > 10 else "low"
                                    image_texts.append(
                                        {
                                            "image_index": idx + 1,
                                            "ocr_text": ocr_text,
                                            "confidence": confidence,
                                        }
                                    )
                                    images_processed += 1
                            except Exception as ocr_exc:
                                self.logger.warning(
                                    "OCR failed for image %s on page %s: %s",
                                    idx + 1,
                                    page_num + 1,
                                    ocr_exc,
                                )
                                raise ocr_exc

                        page_ocr_text = "\n".join(
                            img["ocr_text"] for img in image_texts
                        )
                        combined = (page_text + "\n" + page_ocr_text).strip()

                        pages_data.append(
                            {
                                "page_number": page_num + 1,
                                "text": page_text,
                                "ocr_text": page_ocr_text,
                                "images_with_text": image_texts,
                                "combined_text": combined,
                                "text_word_count": len(page_text.split()),
                                "ocr_word_count": len(page_ocr_text.split()),
                            }
                        )

                        total_text_parts.append(page_text)
                        total_ocr_parts.append(page_ocr_text)

                    total_text = "\n".join(total_text_parts).strip()
                    total_ocr_text = "\n".join(total_ocr_parts).strip()
                    all_text = (total_text + "\n" + total_ocr_text).strip()

                    result_data = {
                        "input_type": input_type,
                        "pages_processed": f"{start + 1}-{end + 1}",
                        "total_pages": len(doc),
                        "ocr_language": ocr_language,
                        "pages_data": pages_data,
                        "summary": {
                            "total_text_word_count": len(total_text.split()),
                            "total_ocr_word_count": len(total_ocr_text.split()),
                            "combined_word_count": len(all_text.split()),
                            "combined_character_count": len(all_text),
                            "images_processed": images_processed,
                        },
                        "combined_text": total_text,
                        "combined_ocr_text": total_ocr_text,
                        "all_text_combined": all_text,
                    }

                    uri_types = ["mcp_uri", "file_uri", "direct_path"]
                    if input_type in uri_types and resource_uri:
                        result_data["resource_uri"] = resource_uri
                        if resolved_path:
                            result_data["resolved_path"] = str(resolved_path)

                    return self._success(result_data)
            except Exception as exc:
                if resource_uri and not (pdf_bytes or pdf_base64):
                    return self._failure(resource_uri, exc)
                elif pdf_bytes is not None:
                    return self._failure("pdf_bytes", exc)
                elif pdf_base64 is not None:
                    return self._failure("pdf_base64", exc)
                else:
                    return self._failure("unknown PDF input", exc)

    def _register_get_pdf_info(self) -> None:
        mcp = self.mcp

        @mcp.tool(name="get_pdf_info")
        def get_pdf_info(
            resource_uri: str | None = None,
            pdf_bytes: str | bytes | None = None,
            pdf_base64: str | None = None,
        ) -> dict[str, Any]:
            """Get metadata and structural info about a PDF referenced by URI ."""
            try:
                pdf_stream, resolved_path, input_type = self._resolve_pdf_input(
                    resource_uri, pdf_bytes, pdf_base64
                )

                file_info = {}
                if resolved_path and resolved_path.exists():
                    stats = resolved_path.stat()
                    file_info = {
                        "size_bytes": stats.st_size,
                        "size_mb": round(stats.st_size / (1024 * 1024), 2),
                        "created": stats.st_ctime,
                        "modified": stats.st_mtime,
                    }

                with fitz.open(stream=pdf_stream, filetype="pdf") as doc:
                    metadata = doc.metadata or {}

                    total_images = 0
                    page_details: list[dict] = []

                    for page_num in range(len(doc)):
                        page = doc[page_num]
                        text = page.get_text() or ""
                        images_count = len(page.get_images())
                        total_images += images_count

                        page_details.append(
                            {
                                "page_number": page_num + 1,
                                "images_count": images_count,
                                "text_length": len(text),
                                "has_text": bool(text.strip()),
                                "page_width": page.rect.width,
                                "page_height": page.rect.height,
                            }
                        )

                    pages_with_text = sum(1 for p in page_details if p["has_text"])
                    pages_with_images = sum(
                        1 for p in page_details if p["images_count"] > 0
                    )

                    result_data = {
                        "input_type": input_type,
                        "pdf_metadata": {
                            "title": metadata.get("title", ""),
                            "author": metadata.get("author", ""),
                            "subject": metadata.get("subject", ""),
                            "creator": metadata.get("creator", ""),
                            "producer": metadata.get("producer", ""),
                            "creation_date": metadata.get("creationDate", ""),
                            "modification_date": metadata.get("modDate", ""),
                        },
                        "document_stats": {
                            "total_pages": len(doc),
                            "total_images": total_images,
                            "pages_with_text": pages_with_text,
                            "pages_with_images": pages_with_images,
                            "is_encrypted": doc.needs_pass,
                            "can_extract_text": not doc.needs_pass,
                        },
                        "page_details": page_details,
                    }

                    uri_types = ["mcp_uri", "file_uri", "direct_path"]
                    if input_type in uri_types and resource_uri:
                        result_data["resource_uri"] = resource_uri
                        if resolved_path:
                            result_data["resolved_path"] = str(resolved_path)
                            result_data["file_info"] = file_info

                    return self._success(result_data)
            except Exception as exc:
                if resource_uri and not (pdf_bytes or pdf_base64):
                    return self._failure(resource_uri, exc)
                elif pdf_bytes is not None:
                    return self._failure("pdf_bytes", exc)
                elif pdf_base64 is not None:
                    return self._failure("pdf_base64", exc)
                else:
                    return self._failure("unknown PDF input", exc)

    def _register_analyze_pdf_structure(self) -> None:
        mcp = self.mcp

        @mcp.tool(name="analyze_pdf_structure")
        def analyze_pdf_structure(
            resource_uri: str | None = None,
            pdf_bytes: str | bytes | None = None,
            pdf_base64: str | None = None,
        ) -> dict[str, Any]:
            """Analyze PDF structure for a PDF referenced by an URI or direct bytes."""
            try:
                pdf_stream, resolved_path, input_type = self._resolve_pdf_input(
                    resource_uri, pdf_bytes, pdf_base64
                )

                with fitz.open(stream=pdf_stream, filetype="pdf") as doc:
                    content = {
                        "pages_with_text": 0,
                        "pages_with_images": 0,
                        "pages_text_only": 0,
                        "pages_images_only": 0,
                        "pages_mixed_content": 0,
                        "total_text_blocks": 0,
                        "total_images": 0,
                    }
                    page_details: list[dict] = []

                    for page_num in range(len(doc)):
                        page = doc[page_num]

                        blocks = page.get_text("dict").get("blocks", [])
                        text_block_count = sum(1 for b in blocks if "lines" in b)

                        images = page.get_images()
                        image_count = len(images)

                        text = (page.get_text() or "").strip()
                        has_text = bool(text)
                        has_images = image_count > 0

                        if has_text and has_images:
                            content_type = "mixed"
                            content["pages_mixed_content"] += 1
                        elif has_text:
                            content_type = "text_only"
                            content["pages_text_only"] += 1
                        elif has_images:
                            content_type = "images_only"
                            content["pages_images_only"] += 1
                        else:
                            content_type = "empty"

                        if has_text:
                            content["pages_with_text"] += 1
                        if has_images:
                            content["pages_with_images"] += 1

                        content["total_text_blocks"] += text_block_count
                        content["total_images"] += image_count

                        page_details.append(
                            {
                                "page_number": page_num + 1,
                                "content_type": content_type,
                                "text_blocks": text_block_count,
                                "image_count": image_count,
                                "text_length": len(text),
                                "dimensions": {
                                    "width": page.rect.width,
                                    "height": page.rect.height,
                                },
                                "rotation": page.rotation,
                            }
                        )

                    empty_pages = (
                        len(doc)
                        - content["pages_text_only"]
                        - content["pages_images_only"]
                        - content["pages_mixed_content"]
                    )

                    summary = {
                        "content_distribution": {
                            "text_only_pages": content["pages_text_only"],
                            "images_only_pages": content["pages_images_only"],
                            "mixed_content_pages": content["pages_mixed_content"],
                            "empty_pages": empty_pages,
                        },
                        "avg_images_per_page": round(
                            content["total_images"] / len(doc), 2
                        ),
                        "avg_text_blocks_per_page": round(
                            content["total_text_blocks"] / len(doc), 2
                        ),
                    }

                    pdf_version = (
                        doc.pdf_version()
                        if hasattr(doc, "pdf_version")
                        else "unknown"
                    )

                    result_data = {
                        "input_type": input_type,
                        "document_structure": {
                            "total_pages": len(doc),
                            "is_encrypted": doc.needs_pass,
                            "pdf_version": pdf_version,
                        },
                        "content_analysis": content,
                        "page_details": page_details,
                        "summary": summary,
                    }

                    uri_types = ["mcp_uri", "file_uri", "direct_path"]
                    if input_type in uri_types and resource_uri:
                        result_data["resource_uri"] = resource_uri
                        if resolved_path:
                            result_data["resolved_path"] = str(resolved_path)

                    return self._success(result_data)
            except Exception as exc:
                if resource_uri and not (pdf_bytes or pdf_base64):
                    return self._failure(resource_uri, exc)
                elif pdf_bytes is not None:
                    return self._failure("pdf_bytes", exc)
                elif pdf_base64 is not None:
                    return self._failure("pdf_base64", exc)
                else:
                    return self._failure("unknown PDF input", exc)