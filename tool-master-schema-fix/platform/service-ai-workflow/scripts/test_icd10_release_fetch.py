"""Probe and download ICD-10 release archives over HTTPS or FTP.

The CDC host is named ``ftp.cdc.gov``, but the production gateway currently
uses an HTTPS directory listing:

    https://ftp.cdc.gov/pub/Health_Statistics/NCHS/Publications/ICD10CM/{fy}/

This script keeps the same archive-selection behavior as
``AcquireReleaseComponent`` while making the transport explicit:

1. ``https`` mode scrapes the directory listing and downloads the selected zip.
2. ``ftp`` mode uses ``ftplib`` to list and download files from the same host.

Examples:
    poetry run python scripts/test_icd10_release_fetch.py --fy 2026 --resolve-only
    poetry run python scripts/test_icd10_release_fetch.py --fy 2026
    poetry run python scripts/test_icd10_release_fetch.py --fy 2026 --protocol ftp

"""

from __future__ import annotations

import argparse
import ftplib
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlparse

import httpx

DEFAULT_BASE_URL = (
    "https://ftp.cdc.gov/pub/Health_Statistics/NCHS/Publications/ICD10CM/{fy}/"
)


class ZipHrefParser(HTMLParser):
    """Collect zip href values from a simple directory listing page."""

    def __init__(self) -> None:
        """Initialize the collected href list."""
        super().__init__()
        self.hrefs: list[str] = []

    def handle_starttag(
        self,
        tag: str,
        attrs: list[tuple[str, str | None]],
    ) -> None:
        """Collect ZIP href values from anchor tags."""
        if tag.lower() != "a":
            return

        href = dict(attrs).get("href")
        if href and href.lower().endswith(".zip"):
            self.hrefs.append(href)


def _select_tabular_archive(candidates: list[str]) -> str:
    """Match the same zip-selection rule used by the gateway component."""
    for candidate in candidates:
        name = candidate.rsplit("/", 1)[-1].lower()
        if "tabular" in name or ("table" in name and "index" in name):
            return candidate

    raise RuntimeError(
        "Could not find a tabular zip. "
        f"Available zips: {[candidate.rsplit('/', 1)[-1] for candidate in candidates]}"
    )


def resolve_https_release_url(listing_url: str) -> str:
    """Resolve the tabular archive from an HTTPS directory listing."""
    with httpx.Client(timeout=30.0, follow_redirects=True) as client:
        response = client.get(listing_url)
        response.raise_for_status()

    parser = ZipHrefParser()
    parser.feed(response.text)
    selected = _select_tabular_archive(parser.hrefs)
    return urljoin(listing_url, selected)


def resolve_ftp_release_path(host: str, directory: str) -> str:
    """Resolve the tabular archive path from an FTP directory listing."""
    with ftplib.FTP(host, timeout=30.0) as ftp:
        ftp.login()
        ftp.cwd(directory)
        entries = ftp.nlst()

    selected = _select_tabular_archive(entries)
    if selected.startswith("/"):
        return selected
    return f"{directory.rstrip('/')}/{selected}"


def download_https(url: str, destination: Path) -> Path:
    """Download an archive over HTTPS."""
    destination.parent.mkdir(parents=True, exist_ok=True)
    with (
        httpx.Client(timeout=300.0, follow_redirects=True) as client,
        client.stream("GET", url) as response,
        destination.open("wb") as file_obj,
    ):
        response.raise_for_status()
        for chunk in response.iter_bytes():
            file_obj.write(chunk)
    return destination


def download_ftp(host: str, remote_path: str, destination: Path) -> Path:
    """Download an archive over FTP."""
    destination.parent.mkdir(parents=True, exist_ok=True)
    with ftplib.FTP(host, timeout=300.0) as ftp:
        ftp.login()
        with destination.open("wb") as file_obj:
            ftp.retrbinary(f"RETR {remote_path}", file_obj.write)
    return destination


def build_listing_url(base_url_template: str, fy: str) -> str:
    """Render the fiscal-year listing URL."""
    return base_url_template.format(fy=fy)


def main() -> int:
    """Run the release probe."""
    parser = argparse.ArgumentParser(
        description=(
            "Resolve and optionally download the ICD-10 tabular archive over "
            "HTTPS or FTP."
        )
    )
    parser.add_argument("--fy", required=True, help="Fiscal year, for example 2026.")
    parser.add_argument(
        "--base-url",
        default=DEFAULT_BASE_URL,
        help="Base listing URL template. Must include {fy}.",
    )
    parser.add_argument(
        "--protocol",
        choices=("auto", "https", "ftp"),
        default="auto",
        help="Transport to use. auto follows the URL scheme.",
    )
    parser.add_argument(
        "--dest-dir",
        default=str(Path.home() / "Downloads"),
        help="Directory where the archive should be written.",
    )
    parser.add_argument(
        "--resolve-only",
        action="store_true",
        help="Only print the resolved archive URL or FTP path.",
    )
    args = parser.parse_args()

    listing_url = build_listing_url(args.base_url, args.fy)
    parsed = urlparse(listing_url)
    protocol = args.protocol
    if protocol == "auto":
        protocol = parsed.scheme or "https"

    if protocol not in {"https", "ftp"}:
        raise RuntimeError(f"Unsupported protocol: {protocol}")

    if protocol == "https":
        resolved = resolve_https_release_url(listing_url)
        print(f"resolved_https_url={resolved}")
        if args.resolve_only:
            return 0

        destination = (
            Path(args.dest_dir).expanduser() / Path(urlparse(resolved).path).name
        )
        download_https(resolved, destination)
        print(f"downloaded_to={destination}")
        return 0

    if not parsed.hostname:
        raise RuntimeError(f"Could not determine FTP host from {listing_url}")

    remote_path = resolve_ftp_release_path(parsed.hostname, parsed.path)
    print(f"resolved_ftp_path={remote_path}")
    if args.resolve_only:
        return 0

    destination = Path(args.dest_dir).expanduser() / Path(remote_path).name
    download_ftp(parsed.hostname, remote_path, destination)
    print(f"downloaded_to={destination}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
