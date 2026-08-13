"""Utilities for Clinical Images Component.

Provides:
- SQL database access to query image metadata from ``dbo.patient_images``
- MCP client helpers to initialize a session and call tools
- PDF download + text extraction via MCP ``read_pdf_text`` tool

All configuration is read from environment variables; see the component
README for the full list.
"""

from __future__ import annotations

import base64
import json
import logging
import os
import urllib.parse
from contextlib import contextmanager
from typing import Any, Generator

import requests
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Connection, Engine

logger = logging.getLogger(__name__)


# ============================================================================
# SQL — engine & connection
# ============================================================================

def create_sql_engine() -> Engine:
    """Build a SQLAlchemy engine.

    Prefers ``SQL_DATABASE_URL``.  Falls back to constructing an ODBC
    connection string from individual ``DB_*`` env vars.

    Raises:
        ValueError: If required ODBC env vars are missing and
            ``SQL_DATABASE_URL`` is not set.
    """
    sql_url = os.getenv("SQL_DATABASE_URL")
    if sql_url:
        return create_engine(sql_url, pool_pre_ping=True)

    driver = os.getenv("ODBC_DRIVER", "ODBC Driver 17 for SQL Server")
    server = os.getenv("DB_SERVER")
    port = os.getenv("SQL_PORT", "1433")
    uid = os.getenv("DB_UID")
    pwd = os.getenv("DB_PWD")
    database = os.getenv("DB_DATABASE")
    encrypt = os.getenv("ENCRYPT", "yes")
    trust = os.getenv("TRUST_SERVER_CERT", "yes")

    missing = [k for k, v in {"DB_SERVER": server, "DB_UID": uid, "DB_PWD": pwd, "DB_DATABASE": database}.items() if not v]
    if missing:
        raise ValueError(f"Missing required database environment variables: {', '.join(missing)}")

    odbc = ";".join([
        f"DRIVER={{{driver}}}",
        f"SERVER={server}",
        f"PORT={port}",
        f"UID={uid}",
        f"PWD={pwd}",
        f"Encrypt={encrypt}",
        f"TrustServerCertificate={trust}",
        f"DATABASE={database}",
    ]) + ";"

    return create_engine(
        f"mssql+pyodbc:///?odbc_connect={urllib.parse.quote_plus(odbc)}",
        pool_pre_ping=True,
    )


@contextmanager
def get_db_connection() -> Generator[Connection, None, None]:
    """Context manager that yields a SQLAlchemy connection and disposes the engine on exit."""
    engine: Engine | None = None
    try:
        engine = create_sql_engine()
        conn = engine.connect()
        try:
            yield conn
        finally:
            conn.close()
    finally:
        if engine:
            engine.dispose()


def query_image_ids_from_sql(enc_ids: list[str]) -> list[dict[str, Any]]:
    """Query ``dbo.patient_images`` for all records belonging to the given enc_ids.

    Args:
        enc_ids: List of encounter IDs (already normalised / deduplicated).

    Returns:
        List of dicts with keys:
        ``enc_id``, ``image_id``, ``create_timestamp``,
        ``image_file``, ``person_id``, ``image_desc``.
        Returns an empty list if ``enc_ids`` is empty or the query fails.
    """
    if not enc_ids:
        logger.warning("query_image_ids_from_sql: no enc_ids provided — skipping query")
        return []

    logger.info(f"Querying patient_images for {len(enc_ids)} enc_id(s)")

    try:
        with get_db_connection() as conn:
            # enc_id is a uniqueidentifier column — explicit CAST required by pyodbc
            placeholders = ", ".join(
                f"CAST(:enc_id_{i} AS UNIQUEIDENTIFIER)" for i in range(len(enc_ids))
            )
            query_str = f"""
                SELECT
                    t.enc_id,
                    t.image_id,
                    t.create_timestamp,
                    t.image_file,
                    t.person_id,
                    t.image_desc
                FROM dbo.patient_images t
                WHERE t.enc_id IN ({placeholders})
                ORDER BY t.enc_id, t.create_timestamp DESC
            """
            params = {f"enc_id_{i}": eid for i, eid in enumerate(enc_ids)}
            rows = conn.execute(text(query_str), params)

            images = [
                {
                    "enc_id": str(row[0]) if row[0] else None,
                    "image_id": str(row[1]) if row[1] else None,
                    "create_timestamp": str(row[2]) if row[2] else None,
                    "image_file": str(row[3]) if row[3] else "",
                    "person_id": str(row[4]) if row[4] else None,
                    "image_desc": str(row[5]) if row[5] else "",
                }
                for row in rows
            ]
            logger.info(f"Found {len(images)} image record(s) for {len(enc_ids)} enc_id(s)")
            return images

    except Exception:
        logger.exception("SQL query failed in query_image_ids_from_sql")
        return []


# ============================================================================
# MCP — session & tool calls
# ============================================================================

def initialize_mcp_session(mcp_url: str) -> dict[str, Any] | None:
    """Open an MCP session against the PDF-extraction server.

    Args:
        mcp_url: Base URL of the MCP server (e.g. ``http://localhost:8000/mcp``).

    Returns:
        Session info dict with keys ``success``, ``session_id``, ``headers``,
        ``mcp_url``; or ``None`` if initialisation fails.
    """
    try:
        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json, text/event-stream",
        }
        payload = {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "initialize",
            "params": {
                "protocolVersion": "2024-11-05",
                "capabilities": {"tools": {}},
                "clientInfo": {"name": "clinical-images-component", "version": "1.0.0"},
            },
        }
        response = requests.post(mcp_url, headers=headers, json=payload, timeout=30)

        if response.status_code != 200:
            logger.error(f"MCP init failed: HTTP {response.status_code} — {response.text[:200]}")
            return None

        session_id = response.headers.get("mcp-session-id")
        if not session_id:
            logger.error("MCP init succeeded but no 'mcp-session-id' header returned")
            return None

        session_headers = {
            "Content-Type": "application/json",
            "Accept": "application/json, text/event-stream",
            "Mcp-Session-Id": session_id,
        }
        # Send required initialised notification
        requests.post(
            mcp_url,
            headers=session_headers,
            json={"jsonrpc": "2.0", "method": "notifications/initialized"},
            timeout=10,
        )

        return {"success": True, "session_id": session_id, "headers": session_headers, "mcp_url": mcp_url}

    except Exception:
        logger.exception("Exception during MCP session initialisation")
        return None


def call_mcp_tool(
    tool_name: str,
    arguments: dict[str, Any],
    session_headers: dict[str, str],
    mcp_url: str,
) -> dict[str, Any]:
    """Invoke a tool on the MCP server and return the parsed result.

    Handles both plain-JSON and SSE (``text/event-stream``) response formats.

    Args:
        tool_name: Name of the MCP tool to call (e.g. ``read_pdf_text``).
        arguments: Tool arguments dict.
        session_headers: Headers including ``Mcp-Session-Id``.
        mcp_url: MCP server URL.

    Returns:
        Parsed result dict, or ``{"error": "..."}`` on failure.
    """
    try:
        payload = {
            "jsonrpc": "2.0",
            "id": 2,
            "method": "tools/call",
            "params": {"name": tool_name, "arguments": arguments},
        }
        response = requests.post(mcp_url, headers=session_headers, json=payload, timeout=60)

        if response.status_code != 200:
            return {"error": f"HTTP {response.status_code}", "details": response.text[:200]}

        def _unwrap_result(result: dict[str, Any]) -> dict[str, Any]:
            """Pull the text content item out of an MCP tool result envelope."""
            tool_result = result.get("result", result)
            for item in tool_result.get("content", []):
                if item.get("type") == "text":
                    try:
                        return json.loads(item["text"])
                    except (json.JSONDecodeError, KeyError):
                        return {"text": item.get("text", "")}
            return tool_result

        content_type = response.headers.get("content-type", "")
        if "text/event-stream" in content_type:
            for line in response.text.strip().splitlines():
                if line.startswith("data:"):
                    data = line[5:].strip()
                    if data:
                        try:
                            return _unwrap_result(json.loads(data))
                        except json.JSONDecodeError:
                            continue
            return {"error": "No parseable data in SSE stream"}

        return _unwrap_result(response.json())

    except Exception as exc:
        return {"error": f"Tool call failed: {exc}"}


# ============================================================================
# PDF download + text extraction
# ============================================================================

def extract_pdf_text_from_url(
    pdf_url: str,
    session_info: dict[str, Any],
) -> dict[str, Any]:
    """Download a PDF from *pdf_url* and extract its text via MCP ``read_pdf_text``.

    Args:
        pdf_url: Publicly accessible URL to the PDF file.
        session_info: Active MCP session dict returned by
            :func:`initialize_mcp_session`.

    Returns:
        Dict with at minimum ``success: bool``.  On success also contains
        ``extracted_text: str``, ``total_pages: int``, ``pages_processed: int``.
        On failure contains ``error: str``.
    """
    if not pdf_url or not session_info:
        return {"success": False, "error": "Invalid parameters: pdf_url or session_info missing"}

    try:
        logger.info(f"Downloading PDF: {pdf_url}")
        response = requests.get(pdf_url, timeout=30)
        response.raise_for_status()

        pdf_bytes = response.content
        if not pdf_bytes:
            return {"success": False, "error": "Downloaded PDF is empty"}

        pdf_base64 = base64.b64encode(pdf_bytes).decode("utf-8")
        logger.info(f"Extracting text from PDF ({len(pdf_bytes):,} bytes)")

        tool_result = call_mcp_tool(
            "read_pdf_text",
            {"pdf_base64": pdf_base64},
            session_info["headers"],
            session_info["mcp_url"],
        )

        if isinstance(tool_result, dict) and tool_result.get("success"):
            return {
                "success": True,
                "extracted_text": tool_result.get("combined_text", ""),
                "total_pages": tool_result.get("total_pages", 0),
                "pages_processed": tool_result.get("pages_processed", 0),
            }

        return {"success": False, "error": tool_result.get("error", "Unknown extraction error")}

    except requests.RequestException as exc:
        logger.error(f"PDF download failed for {pdf_url}: {exc}")
        return {"success": False, "error": f"Download failed: {exc}"}
    except Exception:
        logger.exception(f"Unexpected error processing {pdf_url}")
        return {"success": False, "error": "Unexpected processing error — see logs"}
