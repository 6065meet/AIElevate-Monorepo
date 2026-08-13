import os
import logging
import zipfile
import httpx
from typing import Dict, Any
from haystack import component
from tqdm import tqdm

logger = logging.getLogger(__name__)


@component
class AcquireReleaseComponent:
    """Component to download and locate ICD-10 FY release files from CDC/NCHS."""

    def __init__(self, base_storage_path: str = "./data/icd10"):
        """Initialize with storage path for releases."""
        self.base_storage_path = os.path.abspath(base_storage_path)
        os.makedirs(self.base_storage_path, exist_ok=True)

    async def _resolve_tabular_zip_url(self, fy: str) -> str:
        """Scrape the CDC directory listing to find the tabular zip for a given FY.

        The filename varies across years so we discover it dynamically rather
        than hardcoding a pattern that will rot.
        """
        import re
        base = f"https://ftp.cdc.gov/pub/Health_Statistics/NCHS/Publications/ICD10CM/{fy}/"
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.get(base)
            resp.raise_for_status()

        # Extract all .zip hrefs from the directory listing HTML
        hrefs = re.findall(r'href="([^"]+\.zip)"', resp.text, re.IGNORECASE)
        # Prefer zips whose name suggests the tabular/table-index file
        for href in hrefs:
            name = href.split("/")[-1].lower()
            if "tabular" in name or ("table" in name and "index" in name):
                # href may be absolute path — reconstruct full URL
                if href.startswith("http"):
                    return href
                return f"https://ftp.cdc.gov{href}"

        raise RuntimeError(
            f"Could not find a tabular zip for FY{fy} in CDC directory. "
            f"Available zips: {[h.split('/')[-1] for h in hrefs]}"
        )

    @component.output_types(release_path=str, fy=str)
    async def run_async(self, fy: str, force_refresh: bool = False) -> Dict[str, Any]:
        """Locates or downloads the specified FY release.

        Args:
            fy: The fiscal year to acquire (e.g., '2025').
            force_refresh: Whether to force a re-download if the release exists.
        """
        fy_path = os.path.join(self.base_storage_path, fy)
        os.makedirs(fy_path, exist_ok=True)

        # Resolve the correct zip URL by scraping the CDC directory listing.
        # The filename is inconsistent across fiscal years, e.g.:
        #   FY2025: icd10cm-table-index-2025.zip
        #   FY2024: icd10cm-Table and Index-2024.zip
        url = await self._resolve_tabular_zip_url(fy)

        zip_filename = url.split("/")[-1]
        zip_path = os.path.join(fy_path, zip_filename)

        # Check if already downloaded and extracted
        xml_files = [
            f
            for f in os.listdir(fy_path)
            if f.endswith(".xml") and "tabular" in f.lower()
        ]

        if not xml_files or force_refresh:
            logger.info(f"Downloading ICD-10-CM FY{fy} release from {url}")
            try:
                async with httpx.AsyncClient(timeout=300.0) as client:
                    async with client.stream("GET", url) as response:
                        if response.status_code != 200:
                            raise RuntimeError(
                                f"Failed to download release for FY{fy}: HTTP {response.status_code}"
                            )

                        total_size = int(response.headers.get("content-length", 0))
                        with open(zip_path, "wb") as f, tqdm(
                            total=total_size,
                            unit="iB",
                            unit_scale=True,
                            desc=zip_filename,
                        ) as progress_bar:
                            async for chunk in response.aiter_bytes():
                                f.write(chunk)
                                progress_bar.update(len(chunk))

                logger.info(f"Extracting {zip_path} to {fy_path}")
                with zipfile.ZipFile(zip_path, "r") as zip_ref:
                    zip_ref.extractall(fy_path)

                # Cleanup zip after extraction
                os.remove(zip_path)

            except Exception as e:
                logger.error(f"Error acquiring release for FY{fy}: {e}")
                raise RuntimeError(f"Could not acquire ICD-10 release for FY{fy}: {e}")

        logger.info(f"Acquired release for FY{fy} at {fy_path}")
        return {"release_path": fy_path, "fy": fy}

    @component.output_types(release_path=str, fy=str)
    def run(self, fy: str, force_refresh: bool = False) -> Dict[str, Any]:
        """Synchronous version of run (not recommended for large downloads)."""
        import asyncio

        return asyncio.run(self.run_async(fy=fy, force_refresh=force_refresh))
