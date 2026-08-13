"""Acquire ICD-10 fiscal-year releases from CDC/NCHS."""

import re
import shutil
import tempfile
import zipfile
from pathlib import Path
from typing import Any

import httpx
from haystack import component
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings

logger = setup_logging()


@component
class AcquireReleaseComponent:
    """Download and extract ICD-10-CM release files for a fiscal year."""

    def __init__(self, base_storage_path: str | None = None) -> None:
        """Initialize with the root path where release files are stored."""
        storage_root = base_storage_path or settings.ICD10_STORAGE_PATH
        self.base_storage_path = Path(storage_root).resolve()
        self.base_storage_path.mkdir(parents=True, exist_ok=True)

    async def _resolve_tabular_zip_url(self, fiscal_year: str) -> str:
        """Discover the tabular-list zip URL from the CDC fiscal-year directory."""
        listing_url = settings.CDC_RELEASE_URL.format(fiscal_year=fiscal_year)
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(listing_url)
            response.raise_for_status()

        hrefs = re.findall(r'href="([^"]+\.zip)"', response.text, re.IGNORECASE)
        for href in hrefs:
            name = href.split("/")[-1].lower()
            if "tabular" in name or ("table" in name and "index" in name):
                if href.startswith("http"):
                    return href
                return f"https://ftp.cdc.gov{href}"

        raise RuntimeError(
            f"Could not find a tabular zip for fiscal year {fiscal_year}. "
            f"Available zips: {[h.split('/')[-1] for h in hrefs]}"
        )

    async def _download_release(self, *, url: str, zip_path: Path) -> None:
        """Stream the release ZIP from CDC to a temporary file."""
        async with (
            httpx.AsyncClient(timeout=300.0) as client,
            client.stream("GET", url) as response,
        ):
            response.raise_for_status()
            with zip_path.open("wb") as file_obj:
                async for chunk in response.aiter_bytes():
                    file_obj.write(chunk)

    @staticmethod
    def _expected_xml_name(fiscal_year: str) -> str:
        return f"icd10cm-tabular-{fiscal_year}.xml"

    @staticmethod
    def _tabular_xml_member_score(
        *, member_name: str, fiscal_year: str
    ) -> tuple[int, int]:
        """Score plausible tabular XML archive members and prefer the closest match."""
        normalized_name = Path(member_name).name.lower()
        fiscal_year_token = fiscal_year.lower()
        if not normalized_name.endswith(".xml"):
            return (-1, 0)
        if "tabular" not in normalized_name:
            return (-1, 0)

        score = 0
        score += 4
        if "icd" in normalized_name:
            score += 2
        if "cm" in normalized_name:
            score += 1
        if fiscal_year_token in normalized_name:
            score += 3
        if normalized_name == f"icd10cm-tabular-{fiscal_year_token}.xml":
            score += 5

        return (score, -len(normalized_name))

    def _find_tabular_xml_member(
        self,
        *,
        archive: zipfile.ZipFile,
        fiscal_year: str,
    ) -> str | None:
        """Pick the best-guess tabular XML member from the release archive."""
        best_member: str | None = None
        best_score = (-1, 0)
        for member in archive.namelist():
            score = self._tabular_xml_member_score(
                member_name=member,
                fiscal_year=fiscal_year,
            )
            if score > best_score:
                best_member = member
                best_score = score

        if best_score[0] < 0:
            return None
        return best_member

    def _extract_tabular_xml(
        self,
        *,
        zip_path: Path,
        target_xml_path: Path,
        fiscal_year: str,
    ) -> None:
        """Extract only the ICD-10 tabular XML member from the ZIP archive."""
        expected_xml_name = self._expected_xml_name(fiscal_year)
        with zipfile.ZipFile(zip_path, "r") as archive:
            matching_member = self._find_tabular_xml_member(
                archive=archive,
                fiscal_year=fiscal_year,
            )
            if matching_member is None:
                raise RuntimeError(
                    "Tabular XML member "
                    f"'{expected_xml_name}' not found in {zip_path.name}"
                )

            with (
                archive.open(matching_member, "r") as source,
                target_xml_path.open("wb") as destination,
            ):
                shutil.copyfileobj(source, destination)

    @component.output_types(xml_path=str, fiscal_year=str)
    async def run_async(
        self,
        fiscal_year: str,
        force_refresh: bool = False,
    ) -> dict[str, Any]:
        """Locate or download the requested fiscal-year release."""
        fiscal_year_path = self.base_storage_path / fiscal_year
        fiscal_year_path.mkdir(parents=True, exist_ok=True)
        target_xml_path = fiscal_year_path / self._expected_xml_name(fiscal_year)

        if target_xml_path.exists() and not force_refresh:
            logger.info(
                "Using existing ICD-10 release artifacts",
                fiscal_year=fiscal_year,
                path=str(target_xml_path),
            )
            return {
                "xml_path": str(target_xml_path),
                "fiscal_year": fiscal_year,
            }

        url = await self._resolve_tabular_zip_url(fiscal_year)
        logger.info("Downloading ICD-10 release", fiscal_year=fiscal_year, url=url)
        zip_path: Path | None = None
        try:
            with tempfile.NamedTemporaryFile(suffix=".zip", delete=False) as temp_file:
                zip_path = Path(temp_file.name)
            await self._download_release(url=url, zip_path=zip_path)
            self._extract_tabular_xml(
                zip_path=zip_path,
                target_xml_path=target_xml_path,
                fiscal_year=fiscal_year,
            )
        except Exception as exc:
            logger.error(
                "Failed to acquire ICD-10 release",
                fiscal_year=fiscal_year,
                error=str(exc),
            )
            raise RuntimeError(
                f"Could not acquire ICD-10 release for fiscal year {fiscal_year}: {exc}"
            ) from exc
        finally:
            if zip_path is not None:
                zip_path.unlink(missing_ok=True)

        return {
            "xml_path": str(target_xml_path),
            "fiscal_year": fiscal_year,
        }

    @component.output_types(xml_path=str, fiscal_year=str)
    def run(self, fiscal_year: str, force_refresh: bool = False) -> dict[str, Any]:
        """Run the release acquisition component synchronously."""
        import asyncio

        return asyncio.run(
            self.run_async(
                fiscal_year=fiscal_year,
                force_refresh=force_refresh,
            )
        )
