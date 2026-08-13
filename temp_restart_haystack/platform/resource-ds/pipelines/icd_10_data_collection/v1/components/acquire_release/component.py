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

    @component.output_types(release_path=str, fy=str)
    async def run_async(self, fy: str, force_refresh: bool = False) -> Dict[str, Any]:
        """Locates or downloads the specified FY release.

        Args:
            fy: The fiscal year to acquire (e.g., '2025').
            force_refresh: Whether to force a re-download if the release exists.
        """
        fy_path = os.path.join(self.base_storage_path, fy)
        os.makedirs(fy_path, exist_ok=True)

        # Standard CDC FTP/HTTP URL pattern
        # Example for 2025: https://ftp.cdc.gov/pub/Health_Statistics/NCHS/Publications/ICD10CM/2025/icd10cm-tabular-2025.zip
        url = f"https://ftp.cdc.gov/pub/Health_Statistics/NCHS/Publications/ICD10CM/{fy}/icd10cm-tabular-{fy}.zip"

        zip_filename = f"icd10cm-tabular-{fy}.zip"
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
