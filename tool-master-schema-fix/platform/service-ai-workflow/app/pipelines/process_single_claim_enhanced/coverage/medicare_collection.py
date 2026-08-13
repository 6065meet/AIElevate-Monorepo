"""CMS corpus collection for enhanced Medicare policy analysis."""

from __future__ import annotations

import re
from collections import defaultdict
from collections.abc import Iterable
from datetime import date, datetime
from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.models.denial_enhanced import DenialEnhanced
from app.observability import described_component as component
from app.pipelines.cms_coverage_collection.gateways import CMSCoverageCorpusReader

from .transforms import find_service_line

logger = setup_logging()

POLICY_DENIAL_CATEGORIES = {
    "coverage/benefit",
    "clinical/medical-necessity",
}

_POLICY_DENIAL_CATEGORY_ALIASES = {
    "coverage": "coverage/benefit",
    "benefit": "coverage/benefit",
    "medical_necessity": "clinical/medical-necessity",
    "medical-necessity": "clinical/medical-necessity",
    "clinical_medical_necessity": "clinical/medical-necessity",
}


def is_policy_denial(denied_line: dict[str, Any]) -> bool:
    """Return whether a denied line should run through CMS policy collection."""
    category = _normalize_denial_category(denied_line.get("denial_category"))
    return category in POLICY_DENIAL_CATEGORIES


def is_medicare_context(
    *,
    payer_name: str | None = None,
    payer_alias: str | None = None,
    payer_claim_type: str | None = None,
    policy_bot_enrichment: list[dict[str, Any]] | None = None,
) -> bool:
    """Return whether the claim context is Medicare based on existing payer data."""
    if str(payer_claim_type or "").strip().upper() in {"MA", "MB"}:
        return True

    values = [payer_name, payer_alias]
    for entry in policy_bot_enrichment or []:
        if not isinstance(entry, dict):
            continue
        payer = entry.get("payer") if isinstance(entry.get("payer"), dict) else {}
        plan = entry.get("plan") if isinstance(entry.get("plan"), dict) else {}
        values.extend(
            [
                payer.get("type"),
                payer.get("name"),
                plan.get("name"),
            ]
        )
    return any("medicare" in str(value).lower() for value in values if value)


def _normalize_denial_category(value: Any) -> str:
    category = str(value or "").strip().lower()
    if category in _POLICY_DENIAL_CATEGORY_ALIASES:
        return _POLICY_DENIAL_CATEGORY_ALIASES[category]

    normalized = re.sub(r"[^a-z0-9]+", " ", category).strip()
    if "medical necessity" in normalized:
        return "clinical/medical-necessity"
    if "coverage" in normalized or "benefit" in normalized:
        return "coverage/benefit"
    return category


def parse_cms_date(value: Any) -> date | None:
    """Parse CMS date strings in the formats returned by MCD exports."""
    if value is None:
        return None
    text = str(value).strip()
    if not text or text.upper() in {"N/A", "NA", "NONE", "NULL"}:
        return None
    for fmt in ("%Y-%m-%d", "%Y-%m-%d %H:%M:%S", "%m/%d/%Y", "%m/%d/%y"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def is_service_date_applicable(
    row: dict[str, Any],
    service_date: str | None,
    *,
    start_fields: Iterable[str],
    end_fields: Iterable[str],
) -> bool:
    """Check whether a CMS row applies to the service date when dates are present."""
    service_dt = parse_cms_date(service_date)
    if service_dt is None:
        return True

    start_dt = _first_parsed_date(row, start_fields)
    end_dt = _first_parsed_date(row, end_fields)
    if start_dt and service_dt < start_dt:
        return False
    return not (end_dt and service_dt > end_dt)


def _first_parsed_date(row: dict[str, Any], fields: Iterable[str]) -> date | None:
    for field in fields:
        parsed = parse_cms_date(row.get(field))
        if parsed:
            return parsed
    return None


@component
class MedicareCoverageCollectionNode:
    """Collect CMS NCD/LCD/article corpus documents for denied service lines."""

    def __init__(
        self,
        corpus_reader: CMSCoverageCorpusReader | None = None,
    ) -> None:
        """Initialize CMS coverage lookup dependencies."""
        self.corpus_reader = corpus_reader or CMSCoverageCorpusReader()

    @component.output_types(medicare_coverage_by_line=dict[str, dict[str, Any]])
    def run(
        self,
        denial: DenialEnhanced | dict[str, Any],
        service_lines: list[dict[str, Any]],
        coverage_state: str | None = None,
        service_date: str | None = None,
        payer_name: str | None = None,
        payer_alias: str | None = None,
        payer_claim_type: str | None = None,
        policy_bot_enrichment: list[dict[str, Any]] | None = None,
    ) -> dict[str, Any]:
        """Sync variant is unsupported."""
        raise NotImplementedError(
            "MedicareCoverageCollectionNode only supports async execution. "
            "Use run_async()."
        )

    @component.output_types(medicare_coverage_by_line=dict[str, dict[str, Any]])
    async def run_async(
        self,
        denial: DenialEnhanced | dict[str, Any],
        service_lines: list[dict[str, Any]],
        coverage_state: str | None = None,
        service_date: str | None = None,
        payer_name: str | None = None,
        payer_alias: str | None = None,
        payer_claim_type: str | None = None,
        policy_bot_enrichment: list[dict[str, Any]] | None = None,
    ) -> dict[str, Any]:
        """Collect CMS coverage documents for policy-relevant denied lines."""
        denial_dict = denial.model_dump() if hasattr(denial, "model_dump") else denial
        denied_lines = denial_dict.get("denied_service_lines", [])
        medicare_context = is_medicare_context(
            payer_name=payer_name,
            payer_alias=payer_alias,
            payer_claim_type=payer_claim_type,
            policy_bot_enrichment=policy_bot_enrichment,
        )
        logger.info(
            "CMS corpus collection started: denied_lines=%s medicare_context=%s "
            "coverage_state=%s service_date=%s payer_claim_type=%s",
            len(denied_lines),
            medicare_context,
            coverage_state,
            service_date,
            payer_claim_type,
        )

        results: dict[str, dict[str, Any]] = {}
        groups: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
        document_cache: dict[tuple[str, str, str, str], dict[str, Any]] = {}
        for denied_line in denied_lines:
            result = _base_line_result(
                denied_line=denied_line,
                service_lines=service_lines,
                coverage_state=coverage_state,
                service_date=service_date,
            )
            reference_id = result["reference_id"]
            results[reference_id] = result
            if not _line_is_cms_eligible(
                result=result,
                denied_line=denied_line,
                medicare_context=medicare_context,
            ):
                continue
            groups[(result["coverage_state_abbrev"], result["procedure_code"])].append(
                denied_line
            )

        for (state_abbrev, procedure_code), grouped_denied_lines in groups.items():
            try:
                code_rows = await self.corpus_reader.search_article_code_rows(
                    state_abbrev=state_abbrev,
                    procedure_code=procedure_code,
                    service_date=None,
                )
            except Exception as exc:  # noqa: BLE001
                for denied_line in grouped_denied_lines:
                    reference_id = str(denied_line.get("reference_id") or "")
                    results[reference_id]["collection_errors"].append(
                        _collection_error("cms_coverage_es", str(exc))
                    )
                continue

            for denied_line in grouped_denied_lines:
                reference_id = str(denied_line.get("reference_id") or "")
                await self._apply_corpus_matches(
                    result=results[reference_id],
                    code_rows=code_rows,
                    document_cache=document_cache,
                )

        logger.info(
            "CMS corpus collection ended: lines=%s groups=%s matched_lines=%s",
            len(results),
            len(groups),
            sum(1 for result in results.values() if result.get("cms_evidence_found")),
        )
        return {"medicare_coverage_by_line": results}

    async def _apply_corpus_matches(
        self,
        *,
        result: dict[str, Any],
        code_rows: list[dict[str, Any]],
        document_cache: dict[tuple[str, str, str, str], dict[str, Any]],
    ) -> None:
        article_docs: dict[tuple[str, str, str], dict[str, Any]] = {}
        lcd_docs: dict[tuple[str, str, str], dict[str, Any]] = {}
        ncd_docs: dict[tuple[str, str, str], dict[str, Any]] = {}

        for code_row in code_rows:
            if not is_service_date_applicable(
                code_row,
                result.get("service_date"),
                start_fields=("effective_start",),
                end_fields=("effective_end",),
            ):
                continue
            diagnosis_match = _diagnosis_match(
                result.get("diagnosis_codes") or [],
                covered_codes=code_row.get("covered_icd10_codes") or [],
                noncovered_codes=code_row.get("noncovered_icd10_codes") or [],
            )
            if not diagnosis_match:
                continue

            article_id = str(code_row.get("article_id") or "")
            article_version = str(code_row.get("article_version") or "")
            document_keys = [
                ("article", article_id, article_version),
                *[
                    (
                        "lcd",
                        _normalize_lcd_id(row.get("r_lcd_id")),
                        row.get("r_lcd_version"),
                    )
                    for row in code_row.get("related_local_documents", [])
                    if row.get("r_lcd_id")
                ],
                *[
                    (
                        "article",
                        str(row.get("r_article_id") or ""),
                        row.get("r_article_version"),
                    )
                    for row in code_row.get("related_local_documents", [])
                    if row.get("r_article_id")
                ],
                *[
                    ("ncd", str(row.get("r_ncd_id") or ""), row.get("r_ncd_version"))
                    for row in code_row.get("related_ncd_documents", [])
                    if row.get("r_ncd_id") not in (None, "")
                ],
            ]
            docs = await _search_documents_with_cache(
                self.corpus_reader,
                document_keys=document_keys,
                service_date=result.get("service_date"),
                document_cache=document_cache,
            )
            for key, doc in docs.items():
                kind = key[0]
                if kind == "article":
                    article_docs[key] = doc
                elif kind == "lcd":
                    lcd_docs[key] = doc
                    lcd_ncd_rows = doc.get("_cms_related_ncd_documents") or []
                    ncds = await _search_documents_with_cache(
                        self.corpus_reader,
                        document_keys=[
                            (
                                "ncd",
                                str(row.get("r_ncd_id") or ""),
                                row.get("r_ncd_version"),
                            )
                            for row in lcd_ncd_rows
                            if row.get("r_ncd_id") not in (None, "")
                        ],
                        service_date=result.get("service_date"),
                        document_cache=document_cache,
                    )
                    ncd_docs.update(ncds)
                elif kind == "ncd":
                    ncd_docs[key] = doc

            result["article_candidates"].append(
                {
                    "article_id": article_id,
                    "article_version": article_version,
                    "title": code_row.get("title"),
                    "display_id": code_row.get("display_id"),
                    "status": code_row.get("status"),
                    "effective_start": code_row.get("effective_start"),
                    "effective_end": code_row.get("effective_end"),
                    "diagnosis_match": diagnosis_match,
                    "related_local_documents": code_row.get(
                        "related_local_documents",
                        [],
                    ),
                    "related_ncd_rows_from_article": code_row.get(
                        "related_ncd_documents",
                        [],
                    ),
                }
            )

        for doc in lcd_docs.values():
            doc.pop("_cms_related_ncd_documents", None)
        result["article_documents"] = list(article_docs.values())
        result["lcd_documents"] = list(lcd_docs.values())
        result["ncd_documents"] = list(ncd_docs.values())
        result["lcd_detail"] = (
            result["lcd_documents"][0] if result["lcd_documents"] else None
        )
        result["related_ncd_documents"] = result["ncd_documents"]
        result["related_articles"] = result["article_documents"]
        result["cms_evidence_found"] = bool(result["article_candidates"])


def _base_line_result(
    *,
    denied_line: dict[str, Any],
    service_lines: list[dict[str, Any]],
    coverage_state: str | None,
    service_date: str | None,
) -> dict[str, Any]:
    reference_id = str(denied_line.get("reference_id") or "")
    matched_service_line = find_service_line(service_lines, reference_id) or {}
    service_line_payload = _flatten_service_line(matched_service_line)
    procedure_code = _normalize_code(service_line_payload.get("procedureCode"))
    diagnosis_codes = [
        _normalize_code(dx.get("code"))
        for dx in service_line_payload.get("diagnosisCodes", [])
        if isinstance(dx, dict) and dx.get("code")
    ]
    state_abbrev = str(coverage_state or "").strip().upper()
    return {
        "reference_id": reference_id,
        "skipped": False,
        "skip_reason": None,
        "coverage_state": coverage_state,
        "coverage_state_abbrev": state_abbrev,
        "service_date": service_line_payload.get("serviceDate") or service_date,
        "service_line": service_line_payload,
        "procedure_code": procedure_code,
        "diagnosis_codes": diagnosis_codes,
        "article_candidates": [],
        "article_documents": [],
        "lcd_documents": [],
        "ncd_documents": [],
        "collection_errors": [],
        "cms_evidence_found": False,
        "_matched_service_line": bool(matched_service_line),
    }


def _line_is_cms_eligible(
    *,
    result: dict[str, Any],
    denied_line: dict[str, Any],
    medicare_context: bool,
) -> bool:
    if not medicare_context:
        result["skipped"] = True
        result["skip_reason"] = "Claim context is not Medicare."
        return False
    if not is_policy_denial(denied_line):
        result["skipped"] = True
        result["skip_reason"] = "Denied line is not a coverage-policy denial."
        return False
    if not result.pop("_matched_service_line", False):
        result["collection_errors"].append(
            _collection_error("service_line", "No matching service line")
        )
        return False
    if not result.get("procedure_code"):
        result["collection_errors"].append(
            _collection_error("service_line", "No procedure code")
        )
        return False
    if not result.get("coverage_state_abbrev"):
        result["collection_errors"].append(
            _collection_error("state", "Missing CMS coverage state")
        )
        return False
    return bool(result.get("diagnosis_codes"))


def _flatten_service_line(service_line: dict[str, Any]) -> dict[str, Any]:
    submission = service_line.get("submission") or {}
    return {
        "referenceId": submission.get("referenceId"),
        "procedureCode": _normalize_code(submission.get("procedureCode"))[:5],
        "modifiers": submission.get("modifiers") or [],
        "procedureDescription": submission.get("procedureDescription"),
        "diagnosisCodes": submission.get("diagnosisCodes") or [],
        "serviceDate": submission.get("serviceDate"),
    }


def _diagnosis_match(
    diagnosis_codes: list[str],
    *,
    covered_codes: list[str],
    noncovered_codes: list[str],
) -> dict[str, str]:
    covered = {_normalize_code(code) for code in covered_codes}
    noncovered = {_normalize_code(code) for code in noncovered_codes}
    for code in diagnosis_codes:
        if code in covered:
            return {code: "covered"}
        if code in noncovered:
            return {code: "noncovered"}
    return {}


async def _search_documents_with_cache(
    corpus_reader: CMSCoverageCorpusReader,
    *,
    document_keys: list[tuple[str, str, str | None]],
    service_date: str | None,
    document_cache: dict[tuple[str, str, str, str], dict[str, Any]],
) -> dict[tuple[str, str, str], dict[str, Any]]:
    normalized_keys = [
        _document_cache_key(key, service_date)
        for key in document_keys
        if key[1] not in (None, "")
    ]
    missing = [
        (cache_key[1], cache_key[2], cache_key[3])
        for cache_key in normalized_keys
        if cache_key not in document_cache
    ]
    if missing:
        fetched = await corpus_reader.search_documents(
            document_keys=missing,
            service_date=service_date,
        )
        for key, doc in fetched.items():
            document_cache[_document_cache_key(key, service_date)] = doc

    return {
        (cache_key[1], cache_key[2], cache_key[3]): document_cache[cache_key]
        for cache_key in normalized_keys
        if cache_key in document_cache
    }


def _document_cache_key(
    key: tuple[str, str, str | None],
    service_date: str | None,
) -> tuple[str, str, str, str]:
    return (
        str(service_date or ""),
        str(key[0] or ""),
        str(key[1] or ""),
        str(key[2] or ""),
    )


def _normalize_lcd_id(value: Any) -> str:
    return str(value or "").strip().upper().removeprefix("L")


def _normalize_code(value: Any) -> str:
    return str(value or "").strip().upper()


def _collection_error(source: str, message: str) -> dict[str, str]:
    return {"source": source, "message": message[:500]}
