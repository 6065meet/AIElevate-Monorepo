"""Haystack component for CMS NCD/LCD/article corpus construction."""

from __future__ import annotations

import csv
import io
import sys
import tempfile
import zipfile
from collections import defaultdict
from collections.abc import Callable, Iterable
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from uuid import uuid4

import httpx
from haystack import component
from library_ai_logging.logging_config import setup_logging

from app.pipelines.cms_coverage_collection.corpus_metadata import (
    resolve_stale_builds,
    write_collection_complete,
    write_collection_start,
)
from app.pipelines.cms_coverage_collection.gateways.index_corpus import (
    CMSCoverageCorpusWriter,
)
from app.pipelines.cms_coverage_collection.models import (
    CMSArticleCodeLookup,
    CMSCollectionStats,
    CMSCoverageDocument,
    CMSLocalCoverageArticle,
)

logger = setup_logging()

CMS_DOWNLOAD_SOURCES = {
    "all_article": (
        "https://downloads.cms.gov/medicare-coverage-database/"
        "downloads/exports/all_article.zip"
    ),
    "all_lcd": (
        "https://downloads.cms.gov/medicare-coverage-database/"
        "downloads/exports/all_lcd.zip"
    ),
    "ncd": (
        "https://downloads.cms.gov/medicare-coverage-database/"
        "downloads/exports/ncd.zip"
    ),
}

FINAL_LOCAL_STATUSES = {"A", "R"}


@component
class BuildCMSCoverageCorpusComponent:
    """Download CMS MCD exports and index a compact coverage corpus."""

    def __init__(
        self,
        *,
        writer_factory: Callable[[], CMSCoverageCorpusWriter] | None = None,
        source_urls: dict[str, str] | None = None,
    ) -> None:
        """Initialize writer and CMS download source settings."""
        self.writer_factory = writer_factory or CMSCoverageCorpusWriter
        self.source_urls = source_urls or CMS_DOWNLOAD_SOURCES

    @component.output_types(success=bool, error_message=str | None)
    async def run_async(
        self,
        state_ids: list[str] | None = None,
    ) -> dict[str, Any]:
        """Download CMS exports, parse relevant rows, and index one active run."""
        run_id = uuid4().hex[:12]
        start_time = datetime.now(UTC)
        stats = CMSCollectionStats()
        writer = self.writer_factory()
        metadata_doc_id: str | None = None

        logger.info(
            "Building CMS coverage corpus from MCD download ZIPs",
            run_id=run_id,
        )
        try:
            await writer.validate_target_indices()
            await resolve_stale_builds(writer.data_client)
            metadata_doc_id = await write_collection_start(
                writer.data_client,
                run_id=run_id,
            )

            with tempfile.TemporaryDirectory(prefix="cms-coverage-") as tmp_dir_name:
                tmp_dir = Path(tmp_dir_name)
                extracted_dirs = await self._download_and_extract_sources(
                    tmp_dir,
                    stats,
                )
                corpus = _build_corpus_from_csv(
                    article_dir=extracted_dirs["all_article"],
                    lcd_dir=extracted_dirs["all_lcd"],
                    ncd_dir=extracted_dirs["ncd"],
                    state_filters={
                        _normalize_state_filter(value)
                        for value in state_ids or []
                    },
                )

                await writer.write_articles(
                    articles=corpus.local_articles,
                    run_id=run_id,
                )
                await writer.write_code_lookup(
                    code_lookup=corpus.code_lookup,
                    run_id=run_id,
                )
                await writer.write_documents(
                    documents=corpus.documents,
                    run_id=run_id,
                )

            stats.states_processed = len(
                {
                    article.state_abbrev
                    for article in corpus.local_articles
                    if article.state_abbrev
                }
            )
            stats.articles_written = len(corpus.local_articles)
            stats.code_lookup_written = len(corpus.code_lookup)
            stats.documents_written = len(corpus.documents)

            await writer.activate_run(run_id=run_id)
            await writer.cleanup_inactive_runs(keep_run_id=run_id)
            await write_collection_complete(
                writer.data_client,
                doc_id=metadata_doc_id,
                run_id=run_id,
                success=True,
                start_time=start_time,
                stats=stats,
            )
            logger.info(
                "CMS coverage corpus build complete",
                run_id=run_id,
                states_processed=stats.states_processed,
                articles_written=stats.articles_written,
                code_lookup_written=stats.code_lookup_written,
                documents_written=stats.documents_written,
                errors=stats.errors,
            )
            return {"success": True, "error_message": None}
        except Exception as exc:
            stats.errors += 1
            await writer.cleanup_run(run_id=run_id)
            await write_collection_complete(
                writer.data_client,
                doc_id=metadata_doc_id,
                run_id=run_id,
                success=False,
                start_time=start_time,
                stats=stats,
                error_message=str(exc),
            )
            logger.error(
                "CMS coverage corpus build failed",
                run_id=run_id,
                error=str(exc),
            )
            return {"success": False, "error_message": str(exc)}
        finally:
            await writer.close()

    @component.output_types(success=bool, error_message=str | None)
    def run(self, state_ids: list[str] | None = None) -> dict[str, Any]:
        """Sync variant is unsupported."""
        raise NotImplementedError(
            "BuildCMSCoverageCorpusComponent only supports async execution."
        )

    async def _download_and_extract_sources(
        self,
        tmp_dir: Path,
        stats: CMSCollectionStats,
    ) -> dict[str, Path]:
        extracted: dict[str, Path] = {}
        async with httpx.AsyncClient(timeout=180, follow_redirects=True) as client:
            for source_name, url in self.source_urls.items():
                archive_path = tmp_dir / f"{source_name}.zip"
                source_meta = await _download_file(client, url, archive_path)
                stats.source_files.append(source_meta)
                extract_dir = tmp_dir / source_name
                extract_dir.mkdir()
                _extract_nested_csv_zip(archive_path, extract_dir)
                extracted[source_name] = extract_dir
        return extracted


class _CorpusBuild:
    def __init__(
        self,
        *,
        local_articles: list[CMSLocalCoverageArticle],
        code_lookup: list[CMSArticleCodeLookup],
        documents: list[CMSCoverageDocument],
    ) -> None:
        self.local_articles = local_articles
        self.code_lookup = code_lookup
        self.documents = documents


async def _download_file(
    client: httpx.AsyncClient,
    url: str,
    target_path: Path,
) -> dict[str, Any]:
    async with client.stream("GET", url) as response:
        response.raise_for_status()
        with target_path.open("wb") as output:
            async for chunk in response.aiter_bytes():
                output.write(chunk)
        return {
            "url": url,
            "filename": target_path.name,
            "etag": response.headers.get("etag"),
            "last_modified": response.headers.get("last-modified"),
            "content_length": response.headers.get("content-length"),
        }


def _extract_nested_csv_zip(archive_path: Path, target_dir: Path) -> None:
    with zipfile.ZipFile(archive_path) as outer_zip:
        nested_name = next(
            (
                name
                for name in outer_zip.namelist()
                if name.lower().endswith("_csv.zip")
            ),
            None,
        )
        if not nested_name:
            raise RuntimeError(f"No nested CSV zip found in {archive_path.name}")
        nested_bytes = outer_zip.read(nested_name)
    with zipfile.ZipFile(io.BytesIO(nested_bytes)) as csv_zip:
        for member in csv_zip.infolist():
            _validate_zip_member(member.filename)
            csv_zip.extract(member, target_dir)


def _validate_zip_member(member_name: str) -> None:
    path = Path(member_name)
    if path.is_absolute() or ".." in path.parts:
        raise RuntimeError(f"Unsafe ZIP member path: {member_name}")


def _build_corpus_from_csv(
    *,
    article_dir: Path,
    lcd_dir: Path,
    ncd_dir: Path,
    state_filters: set[str],
) -> _CorpusBuild:
    csv.field_size_limit(sys.maxsize)
    state_by_id = {
        row["state_id"]: _normalize_state_filter(row.get("state_abbrev"))
        for row in _csv_rows(article_dir / "state_lookup.csv")
    }
    state_filters = {state_by_id.get(value, value) for value in state_filters}
    contractor_states = _contractor_states(
        article_dir / "contractor_jurisdiction.csv",
        state_by_id,
    )

    articles = {
        _article_key(row): row
        for row in _csv_rows(article_dir / "article.csv")
        if row.get("status") in FINAL_LOCAL_STATUSES and row.get("article_id")
    }
    lcds = {
        _lcd_key(row): row
        for row in _csv_rows(lcd_dir / "lcd.csv")
        if row.get("status") in FINAL_LOCAL_STATUSES and row.get("lcd_id")
    }
    ncds = {
        _ncd_key(row): row
        for row in _csv_rows(ncd_dir / "ncd_trkg.csv")
        if row.get("NCD_id")
    }

    article_states, article_contractors = _article_state_maps(
        article_dir / "article_x_contractor.csv",
        articles.keys(),
        contractor_states,
    )
    if state_filters:
        article_states = {
            key: sorted(set(states).intersection(state_filters))
            for key, states in article_states.items()
            if set(states).intersection(state_filters)
        }
        articles = {key: row for key, row in articles.items() if key in article_states}

    hcpcs_by_article = _code_map(
        article_dir / "article_x_hcpc_code.csv",
        "hcpc_code_id",
        articles.keys(),
    )
    covered_by_article = _code_map(
        article_dir / "article_x_icd10_covered.csv",
        "icd10_code_id",
        articles.keys(),
    )
    noncovered_by_article = _code_map(
        article_dir / "article_x_icd10_noncovered.csv",
        "icd10_code_id",
        articles.keys(),
    )
    related_local_by_article = _relation_map(
        article_dir / "article_related_documents.csv",
        articles.keys(),
        fields=("r_lcd_id", "r_lcd_version", "r_article_id", "r_article_version"),
    )
    related_ncd_by_article = _relation_map(
        article_dir / "article_related_ncd_documents.csv",
        articles.keys(),
        fields=("r_ncd_id", "r_ncd_version"),
    )
    lcd_related_ncd = _relation_map(
        lcd_dir / "lcd_related_ncd_documents.csv",
        lcds.keys(),
        key_factory=lambda row: (
            _normalize_lcd_id(row.get("lcd_id")),
            str(row.get("lcd_version") or ""),
        ),
        fields=("r_ncd_id", "r_ncd_version"),
    )

    local_articles: list[CMSLocalCoverageArticle] = []
    code_lookup: list[CMSArticleCodeLookup] = []
    documents: dict[tuple[str, str, str], CMSCoverageDocument] = {}
    related_lcd_keys: set[tuple[str, str]] = set()
    related_article_keys: set[tuple[str, str]] = set()
    related_ncd_keys: set[tuple[str, str]] = set()

    for article_key, article in sorted(articles.items()):
        state_abbrevs = sorted(article_states.get(article_key, []))
        if not state_abbrevs:
            continue
        for state_abbrev in state_abbrevs:
            local_articles.append(
                _build_local_article(
                    article,
                    state_abbrev=state_abbrev,
                    state_id=_state_id_for_abbrev(state_by_id, state_abbrev),
                )
            )
        documents[_document_key("article", article_key)] = _build_article_document(
            article
        )
        hcpcs_codes = hcpcs_by_article.get(article_key, [])
        if not hcpcs_codes:
            continue
        related_local = related_local_by_article.get(article_key, [])
        related_ncd = related_ncd_by_article.get(article_key, [])
        for related_row in related_local:
            if related_row.get("r_lcd_id"):
                related_lcd_keys.add(
                    (
                        _normalize_lcd_id(related_row.get("r_lcd_id")),
                        str(related_row.get("r_lcd_version") or ""),
                    )
                )
            if related_row.get("r_article_id"):
                related_article_keys.add(
                    (
                        str(related_row.get("r_article_id") or ""),
                        str(related_row.get("r_article_version") or ""),
                    )
                )
        for related_row in related_ncd:
            if related_row.get("r_ncd_id") not in (None, ""):
                related_ncd_keys.add(
                    (
                        str(related_row.get("r_ncd_id") or ""),
                        str(related_row.get("r_ncd_version") or ""),
                    )
                )
        code_lookup.append(
            CMSArticleCodeLookup(
                article_id=article_key[0],
                article_version=article_key[1],
                display_id=_optional_str(article.get("display_id")),
                title=_optional_str(article.get("title")),
                status=_optional_str(article.get("status")),
                effective_start=_optional_date_str(article.get("article_eff_date")),
                effective_end=_optional_date_str(
                    article.get("article_end_date")
                    or article.get("date_retired")
                    or article.get("article_rev_end_date")
                ),
                state_abbrevs=state_abbrevs,
                contractor_ids=sorted(article_contractors.get(article_key, [])),
                hcpcs_codes=hcpcs_codes,
                covered_icd10_codes=covered_by_article.get(article_key, []),
                noncovered_icd10_codes=noncovered_by_article.get(article_key, []),
                related_local_documents=related_local,
                related_ncd_documents=related_ncd,
            )
        )

    for key in related_article_keys:
        article = articles.get(key)
        if article:
            documents[_document_key("article", key)] = _build_article_document(article)

    for key in related_lcd_keys:
        lcd = lcds.get(key)
        if not lcd:
            continue
        lcd_ncd_rows = lcd_related_ncd.get(key, [])
        for related_row in lcd_ncd_rows:
            if related_row.get("r_ncd_id") not in (None, ""):
                related_ncd_keys.add(
                    (
                        str(related_row.get("r_ncd_id") or ""),
                        str(related_row.get("r_ncd_version") or ""),
                    )
                )
        documents[_document_key("lcd", key)] = _build_lcd_document(
            lcd,
            related_ncd_documents=lcd_ncd_rows,
        )

    for key in related_ncd_keys:
        ncd = ncds.get(key) or ncds.get((key[0], ""))
        if ncd:
            documents[_document_key("ncd", _ncd_key(ncd))] = _build_ncd_document(ncd)

    return _CorpusBuild(
        local_articles=local_articles,
        code_lookup=code_lookup,
        documents=list(documents.values()),
    )


def _csv_rows(path: Path) -> Iterable[dict[str, str]]:
    with path.open(newline="", encoding="utf-8-sig", errors="replace") as file_obj:
        yield from csv.DictReader(file_obj)


def _contractor_states(
    path: Path,
    state_by_id: dict[str, str],
) -> dict[tuple[str, str, str], set[str]]:
    states: dict[tuple[str, str, str], set[str]] = defaultdict(set)
    for row in _csv_rows(path):
        state_abbrev = state_by_id.get(str(row.get("state_id") or ""))
        if not state_abbrev:
            continue
        states[
            (
                str(row.get("contractor_id") or ""),
                str(row.get("contractor_type_id") or ""),
                str(row.get("contractor_version") or ""),
            )
        ].add(state_abbrev)
    return states


def _article_state_maps(
    path: Path,
    article_keys: Iterable[tuple[str, str]],
    contractor_states: dict[tuple[str, str, str], set[str]],
) -> tuple[dict[tuple[str, str], list[str]], dict[tuple[str, str], set[str]]]:
    article_key_set = set(article_keys)
    states_by_article: dict[tuple[str, str], set[str]] = defaultdict(set)
    contractors_by_article: dict[tuple[str, str], set[str]] = defaultdict(set)
    for row in _csv_rows(path):
        key = _article_key(row)
        if key not in article_key_set:
            continue
        contractor_id = str(row.get("contractor_id") or "")
        contract_key = (
            contractor_id,
            str(row.get("contractor_type_id") or ""),
            str(row.get("contractor_version") or ""),
        )
        states_by_article[key].update(contractor_states.get(contract_key, set()))
        if contractor_id:
            contractors_by_article[key].add(contractor_id)
    return (
        {key: sorted(values) for key, values in states_by_article.items()},
        contractors_by_article,
    )


def _code_map(
    path: Path,
    code_field: str,
    article_keys: Iterable[tuple[str, str]],
) -> dict[tuple[str, str], list[str]]:
    article_key_set = set(article_keys)
    values: dict[tuple[str, str], set[str]] = defaultdict(set)
    for row in _csv_rows(path):
        key = _article_key(row)
        if key not in article_key_set:
            continue
        code = _normalize_code(row.get(code_field))
        if code:
            values[key].add(code)
    return {key: sorted(codes) for key, codes in values.items()}


def _relation_map(
    path: Path,
    valid_keys: Iterable[tuple[str, str]],
    *,
    fields: tuple[str, ...],
    key_factory: Callable[[dict[str, str]], tuple[str, str]] | None = None,
) -> dict[tuple[str, str], list[dict[str, str]]]:
    valid_key_set = set(valid_keys)
    values: dict[tuple[str, str], list[dict[str, str]]] = defaultdict(list)
    seen: dict[tuple[str, str], set[tuple[tuple[str, str], ...]]] = defaultdict(set)
    for row in _csv_rows(path):
        key = key_factory(row) if key_factory else _article_key(row)
        if key not in valid_key_set:
            continue
        relation = {
            field: _normalize_lcd_id(row.get(field))
            if field == "r_lcd_id"
            else str(row.get(field))
            for field in fields
            if row.get(field) not in (None, "")
        }
        if not relation:
            continue
        relation_key = tuple(sorted(relation.items()))
        if relation_key in seen[key]:
            continue
        seen[key].add(relation_key)
        values[key].append(relation)
    return values


def _build_local_article(
    row: dict[str, str],
    *,
    state_abbrev: str,
    state_id: str | None,
) -> CMSLocalCoverageArticle:
    return CMSLocalCoverageArticle(
        article_id=str(row.get("article_id")),
        article_version=_optional_str(row.get("article_version")),
        state_id=state_id,
        state_abbrev=state_abbrev,
        title=_optional_str(row.get("title")),
        status=_optional_str(row.get("status")),
        effective_date=_optional_date_str(row.get("article_eff_date")),
        retirement_date=_optional_date_str(
            row.get("article_end_date")
            or row.get("date_retired")
            or row.get("article_rev_end_date")
        ),
    )


def _build_article_document(row: dict[str, str]) -> CMSCoverageDocument:
    return CMSCoverageDocument(
        document_type="article",
        document_id=str(row.get("article_id") or ""),
        document_version=_optional_str(row.get("article_version")),
        document_display_id=_optional_str(row.get("display_id")),
        status=_optional_str(row.get("status")),
        effective_start=_optional_date_str(row.get("article_eff_date")),
        effective_end=_optional_date_str(
            row.get("article_end_date")
            or row.get("date_retired")
            or row.get("article_rev_end_date")
        ),
        title=_optional_str(row.get("title")),
        text=_join_text_fields(
            row,
            (
                "description",
                "other_comments",
                "add_icd10_info",
                "cms_cov_policy",
                "keywords",
            ),
        ),
    )


def _build_lcd_document(
    row: dict[str, str],
    *,
    related_ncd_documents: list[dict[str, str]],
) -> CMSCoverageDocument:
    return CMSCoverageDocument(
        document_type="lcd",
        document_id=str(row.get("lcd_id") or ""),
        document_version=_optional_str(row.get("lcd_version")),
        document_display_id=_optional_str(
            row.get("display_id") or row.get("determination_number")
        ),
        status=_optional_str(row.get("status")),
        effective_start=_optional_date_str(
            row.get("rev_eff_date") or row.get("orig_det_eff_date")
        ),
        effective_end=_optional_date_str(
            row.get("rev_end_date")
            or row.get("ent_det_end_date")
            or row.get("date_retired")
        ),
        title=_optional_str(row.get("title")),
        text=_join_text_fields(
            row,
            (
                "indication",
                "diagnoses_support",
                "diagnoses_dont_support",
                "coding_guidelines",
                "doc_reqs",
                "util_guide",
                "associated_info",
                "add_icd10_info",
                "summary_of_evidence",
                "analysis_of_evidence",
                "bibliography",
                "cms_cov_policy",
                "keywords",
            ),
        ),
        related_ncd_documents=related_ncd_documents,
    )


def _build_ncd_document(row: dict[str, str]) -> CMSCoverageDocument:
    return CMSCoverageDocument(
        document_type="ncd",
        document_id=str(row.get("NCD_id") or ""),
        document_version=_optional_str(row.get("NCD_vrsn_num")),
        document_display_id=_optional_str(row.get("NCD_mnl_sect")),
        status=None,
        effective_start=_optional_date_str(row.get("NCD_efctv_dt")),
        effective_end=_optional_date_str(row.get("NCD_trmntn_dt")),
        title=_optional_str(row.get("NCD_mnl_sect_title")),
        text=_join_text_fields(
            row,
            (
                "itm_srvc_desc",
                "indctn_lmtn",
                "xref_txt",
                "othr_txt",
                "rev_hstry",
                "ncd_keyword",
            ),
        ),
    )


def _join_text_fields(row: dict[str, str], fields: tuple[str, ...]) -> str:
    parts = []
    for field in fields:
        value = row.get(field)
        if value and value.strip():
            parts.append(f"{field}: {value.strip()}")
    return "\n".join(parts)


def _article_key(row: dict[str, Any]) -> tuple[str, str]:
    return (str(row.get("article_id") or ""), str(row.get("article_version") or ""))


def _lcd_key(row: dict[str, Any]) -> tuple[str, str]:
    return (_normalize_lcd_id(row.get("lcd_id")), str(row.get("lcd_version") or ""))


def _ncd_key(row: dict[str, Any]) -> tuple[str, str]:
    return (str(row.get("NCD_id") or ""), str(row.get("NCD_vrsn_num") or ""))


def _document_key(kind: str, key: tuple[str, str]) -> tuple[str, str, str]:
    return (kind, key[0], key[1])


def _state_id_for_abbrev(
    state_by_id: dict[str, str],
    state_abbrev: str,
) -> str | None:
    for state_id, abbrev in state_by_id.items():
        if abbrev == state_abbrev:
            return state_id
    return None


def _normalize_state_filter(value: Any) -> str:
    return str(value or "").strip().upper()


def _normalize_lcd_id(value: Any) -> str:
    return str(value or "").strip().upper().removeprefix("L")


def _normalize_code(value: Any) -> str:
    return str(value or "").strip().upper()


def _optional_str(value: Any) -> str | None:
    if value in (None, ""):
        return None
    return str(value)


def _optional_date_str(value: Any) -> str | None:
    text = _optional_str(value)
    if text is None or text.upper() in {"N/A", "NA", "NONE", "NULL"}:
        return None
    return text
