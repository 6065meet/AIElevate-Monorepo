"""Download and extract recent ICD-10-CM tabular archives from CDC.

The CDC host is named ``ftp.cdc.gov``, but the working public endpoint for this
workflow is HTTPS directory listing, not anonymous FTP.

By default this script:

1. Discovers all 4-digit fiscal-year directories under the CDC ICD10CM root.
2. Selects the latest five years.
3. Resolves the tabular archive for each year using the same matching rule as
   the gateway: prefer names containing ``tabular`` or both ``table`` and
   ``index``.
4. Downloads each archive into ``~/Downloads/icd10/<year>/``.
5. Extracts each archive into ``~/Downloads/icd10/<year>/extracted/``.

Example:
    poetry run python scripts/download_icd10_tabular_history.py

"""

from __future__ import annotations

import argparse
import re
import zipfile
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlparse

import httpx

CDC_ROOT_URL = "https://ftp.cdc.gov/pub/Health_Statistics/NCHS/Publications/ICD10CM/"


class DirectoryListingParser(HTMLParser):
    """Collect href values from the CDC directory listing pages."""

    def __init__(self) -> None:
        """Initialize the href accumulator."""
        super().__init__()
        self.hrefs: list[str] = []

    def handle_starttag(
        self,
        tag: str,
        attrs: list[tuple[str, str | None]],
    ) -> None:
        """Capture anchor href attributes from the listing page."""
        if tag.lower() != "a":
            return

        href = dict(attrs).get("href")
        if href:
            self.hrefs.append(href)


def fetch_listing(client: httpx.Client, url: str) -> list[str]:
    """Return all href values from a CDC directory listing page."""
    response = client.get(url)
    response.raise_for_status()

    parser = DirectoryListingParser()
    parser.feed(response.text)
    return parser.hrefs


def find_recent_years(client: httpx.Client, *, count: int) -> list[str]:
    """Discover the most recent fiscal-year directories."""
    hrefs = fetch_listing(client, CDC_ROOT_URL)
    years = sorted(
        {
            match.group(1)
            for href in hrefs
            if (match := re.search(r"(?:^|/)(\d{4})/?$", href.strip()))
        },
        key=int,
    )
    if len(years) < count:
        raise RuntimeError(
            f"Only found {len(years)} year directories at {CDC_ROOT_URL}"
        )
    return years[-count:]


def select_tabular_archive(hrefs: list[str]) -> str:
    """Select the tabular/table+index archive from a year directory listing."""
    zip_hrefs = [href for href in hrefs if href.lower().endswith(".zip")]
    for href in zip_hrefs:
        name = href.rsplit("/", 1)[-1].lower()
        if "tabular" in name or ("table" in name and "index" in name):
            return href

    raise RuntimeError(
        "Could not find a tabular archive. "
        f"Available zips: {[href.rsplit('/', 1)[-1] for href in zip_hrefs]}"
    )


def resolve_year_archive_url(client: httpx.Client, year: str) -> str:
    """Resolve the archive URL for one fiscal year."""
    year_url = urljoin(CDC_ROOT_URL, f"{year}/")
    hrefs = fetch_listing(client, year_url)
    selected = select_tabular_archive(hrefs)
    return urljoin(year_url, selected)


def download_archive(client: httpx.Client, url: str, destination: Path) -> Path:
    """Download one archive to disk."""
    destination.parent.mkdir(parents=True, exist_ok=True)
    with client.stream("GET", url) as response:
        response.raise_for_status()
        with destination.open("wb") as file_obj:
            for chunk in response.iter_bytes():
                file_obj.write(chunk)
    return destination


def extract_archive(zip_path: Path, destination: Path) -> None:
    """Extract one archive."""
    destination.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zip_path, "r") as archive:
        archive.extractall(destination)


def process_year(
    client: httpx.Client,
    year: str,
    output_root: Path,
) -> tuple[str, Path]:
    """Download and extract one year's tabular archive."""
    archive_url = resolve_year_archive_url(client, year)
    archive_name = Path(urlparse(archive_url).path).name
    year_dir = output_root / year
    zip_path = year_dir / archive_name
    extract_dir = year_dir / "extracted"

    print(f"[{year}] archive_url={archive_url}")
    download_archive(client, archive_url, zip_path)
    print(f"[{year}] downloaded_to={zip_path}")
    extract_archive(zip_path, extract_dir)
    print(f"[{year}] extracted_to={extract_dir}")
    return year, zip_path


def main() -> int:
    """Run the historical download."""
    parser = argparse.ArgumentParser(
        description=(
            "Download and extract the latest ICD-10-CM tabular/table+index "
            "archives from the CDC HTTPS directory listings."
        )
    )
    parser.add_argument(
        "--count",
        type=int,
        default=5,
        help="How many recent fiscal years to fetch. Default: 5.",
    )
    parser.add_argument(
        "--dest-dir",
        default=str(Path.home() / "Downloads" / "icd10"),
        help="Destination root directory. Default: ~/Downloads/icd10",
    )
    args = parser.parse_args()

    output_root = Path(args.dest_dir).expanduser()
    output_root.mkdir(parents=True, exist_ok=True)

    with httpx.Client(timeout=300.0, follow_redirects=True) as client:
        years = find_recent_years(client, count=args.count)
        print(f"years={years}")
        for year in years:
            process_year(client, year, output_root)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
