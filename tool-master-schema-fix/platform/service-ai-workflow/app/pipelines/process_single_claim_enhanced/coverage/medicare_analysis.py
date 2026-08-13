# ruff: noqa: E501
"""Structured Medicare NCD/LCD/article analysis for enhanced coverage."""

from __future__ import annotations

import html
import json
import re
from typing import Annotated, Any, Literal

from haystack.dataclasses import ChatMessage
from haystack.utils import Secret
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.components.llm.retry_chat_generator import RetryableChatGenerator
from app.components.llm.structured_chat import run_pydantic_chat_async
from app.core.config import settings
from app.models.denial_enhanced import DenialEnhanced
from app.observability import described_component as component

from .medicare_collection import is_policy_denial


class NCDAnalysisResult(BaseModel):
    """Structured result for national coverage document analysis."""

    model_config = ConfigDict(extra="forbid")

    matched: Literal["yes", "no", "ambiguous"] = Field(...)
    document_id: str | None = Field(default=None)
    document_title: str | None = Field(default=None)
    coverage_effect: Literal[
        "covered",
        "non_covered",
        "conditional",
        "not_addressed",
        "ambiguous",
    ] = Field(...)
    decisive: bool = Field(...)
    need_lcd_article: bool = Field(...)
    need_payer_policy: bool = Field(...)
    missing_facts: list[str] = Field(default_factory=list)
    evidence: list[str] = Field(default_factory=list)
    rationale: str = Field(...)


class LCDArticleAnalysisResult(BaseModel):
    """Structured result for local coverage document and article analysis."""

    model_config = ConfigDict(extra="forbid")

    matched: Literal["yes", "no", "ambiguous"] = Field(...)
    document_id: str | None = Field(default=None)
    document_title: str | None = Field(default=None)
    coverage_effect: Literal[
        "covered",
        "non_covered",
        "conditional",
        "implementation_only",
        "not_addressed",
        "ambiguous",
    ] = Field(...)
    decisive: bool = Field(...)
    need_payer_policy: bool = Field(...)
    missing_facts: list[str] = Field(default_factory=list)
    evidence: list[str] = Field(default_factory=list)
    rationale: str = Field(...)


class MedicarePolicyLineResult(BaseModel):
    """Final Medicare policy route for a denied service line."""

    model_config = ConfigDict(extra="forbid")

    final_decision: Literal[
        "route_to_other_agents",
        "medicare_rule_supports_denial",
        "medicare_rule_supports_appeal",
        "need_lcd_article_analysis",
        "need_payer_policy",
        "ambiguous_human_review",
    ] = Field(...)
    route: Literal["other_agents", "ncd", "lcd_article", "payer_policy"] = Field(...)
    rationale: str = Field(...)
    evidence: list[
        Annotated[
            str,
            StringConstraints(strip_whitespace=True, min_length=1, max_length=500),
        ]
    ] = Field(default_factory=list, max_length=8)
    missing_facts: list[str] = Field(default_factory=list)
    denied_line: dict[str, Any] | None = Field(default=None)
    ncd_result: NCDAnalysisResult | None = Field(default=None)
    lcd_article_result: LCDArticleAnalysisResult | None = Field(default=None)
    collection_errors: list[dict[str, Any]] = Field(default_factory=list)
    document_counts: dict[str, int] = Field(default_factory=dict)


def clean_cms_text(value: Any) -> str:
    """Convert CMS escaped HTML fields to compact plain text."""
    if not value:
        return ""
    text = html.unescape(str(value))
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def compact_cms_doc(
    doc: dict[str, Any],
    kind: str,
    *,
    max_chars: int = 18000,
) -> dict[str, Any]:
    """Build a compact prompt-safe document from a CMS API row."""
    text = clean_cms_text(doc.get("text"))
    if not text:
        text_parts = []
        for key, value in doc.items():
            if isinstance(value, str):
                cleaned = clean_cms_text(value)
                if cleaned:
                    text_parts.append(f"{key}: {cleaned}")
        text = "\n".join(text_parts)
    return {
        "kind": kind,
        "id": (
            doc.get("document_display_id")
            or doc.get("lcd_id")
            or doc.get("article_id")
            or doc.get("document_id")
        ),
        "title": doc.get("title"),
        "status": doc.get("status"),
        "effective_date": (
            doc.get("effective_date")
            or doc.get("orig_det_eff_date")
            or doc.get("effective_start")
        ),
        "end_date": (
            doc.get("effective_end_date")
            or doc.get("date_retired")
            or doc.get("effective_end")
        ),
        "text": text[:max_chars],
    }


@component
class MedicarePolicyAnalysisNode:
    """Analyze collected CMS coverage documents for denied service lines."""

    def __init__(
        self,
        llm_generator: RetryableChatGenerator | None = None,
    ) -> None:
        """Initialize structured chat generator."""
        self.llm_generator = llm_generator or RetryableChatGenerator(
            model=settings.GPT_MODEL_NAME or "inclusionAI/Qwen3-32B-AWorld",
            api_key=Secret.from_token(settings.CHAT_OPENAI_API_KEY or "not-used"),
            api_base_url=settings.LLM_SERVICE_URL,
            max_retries=3,
            wait_start=settings.LLM_RETRY_WAIT_START,
            wait_multiplier=settings.LLM_RETRY_WAIT_MULTIPLIER,
            max_wait=settings.LLM_RETRY_MAX_WAIT,
        )
        self.max_tokens = 2200

    @component.output_types(medicare_policy_by_line=dict[str, dict[str, Any]])
    def run(
        self,
        denial: DenialEnhanced | dict[str, Any],
        medicare_coverage_by_line: dict[str, dict[str, Any]],
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Sync variant is unsupported."""
        raise NotImplementedError(
            "MedicarePolicyAnalysisNode only supports async execution. "
            "Use run_async()."
        )

    @component.output_types(medicare_policy_by_line=dict[str, dict[str, Any]])
    async def run_async(
        self,
        denial: DenialEnhanced | dict[str, Any],
        medicare_coverage_by_line: dict[str, dict[str, Any]],
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Analyze Medicare policy documents for every denied line."""
        denial_dict = denial.model_dump() if hasattr(denial, "model_dump") else denial
        results: dict[str, dict[str, Any]] = {}
        for denied_line in denial_dict.get("denied_service_lines", []):
            reference_id = str(denied_line.get("reference_id") or "")
            coverage_data = medicare_coverage_by_line.get(reference_id, {})
            result = await self._analyze_line(
                denied_line=denied_line,
                coverage_data=coverage_data,
                temperature=temperature,
            )
            results[reference_id] = result.model_dump(mode="json")
        return {"medicare_policy_by_line": results}

    async def _analyze_line(
        self,
        *,
        denied_line: dict[str, Any],
        coverage_data: dict[str, Any],
        temperature: float,
    ) -> MedicarePolicyLineResult:
        collection_errors = coverage_data.get("collection_errors") or []
        document_counts = {
            "ncd": len(coverage_data.get("ncd_documents") or []),
            "lcd": len(coverage_data.get("lcd_documents") or []),
            "article": len(coverage_data.get("article_documents") or []),
        }
        if not is_policy_denial(denied_line):
            return MedicarePolicyLineResult(
                final_decision="route_to_other_agents",
                route="other_agents",
                rationale=(
                    "Denied line is not classified as a coverage-policy or "
                    "medical-necessity denial."
                ),
                evidence=[str(denied_line.get("analysis") or "No denial analysis.")],
                missing_facts=[],
                denied_line=denied_line,
                collection_errors=collection_errors,
                document_counts=document_counts,
            )
        if coverage_data.get("skipped"):
            return MedicarePolicyLineResult(
                final_decision="route_to_other_agents",
                route="other_agents",
                rationale=str(
                    coverage_data.get("skip_reason")
                    or "Medicare policy review was not applicable."
                ),
                evidence=[],
                missing_facts=[],
                denied_line=denied_line,
                collection_errors=collection_errors,
                document_counts=document_counts,
            )

        service_line = coverage_data.get("service_line") or {}
        ncd_docs = (
            coverage_data.get("related_ncd_documents")
            or coverage_data.get("ncd_documents")
            or []
        )
        lcd_docs = coverage_data.get("lcd_documents") or []
        if not lcd_docs and coverage_data.get("lcd_detail"):
            lcd_docs = [coverage_data["lcd_detail"]]
        article_docs = (
            coverage_data.get("related_articles")
            or coverage_data.get("article_documents")
            or []
        )
        local_docs_available = bool(lcd_docs or article_docs)

        if not ncd_docs and not local_docs_available:
            return _no_cms_evidence_result(
                denied_line=denied_line,
                collection_errors=collection_errors,
                document_counts=document_counts,
            )

        if ncd_docs:
            ncd_result = await self._analyze_ncds(
                service_line=service_line,
                denied_line=denied_line,
                ncd_docs=ncd_docs,
                temperature=temperature,
            )
        else:
            ncd_result = _empty_ncd_result(local_docs_available=local_docs_available)

        lcd_article_result = None
        if ncd_result.need_lcd_article:
            if local_docs_available:
                lcd_article_result = await self._analyze_lcd_articles(
                    service_line=service_line,
                    denied_line=denied_line,
                    lcd_docs=lcd_docs,
                    article_docs=article_docs,
                    temperature=temperature,
                )
            else:
                lcd_article_result = _empty_lcd_article_result()

        return self._make_final_decision(
            denied_line=denied_line,
            ncd_result=ncd_result,
            lcd_article_result=lcd_article_result,
            collection_errors=collection_errors,
            document_counts=document_counts,
        )

    async def _analyze_ncds(
        self,
        *,
        service_line: dict[str, Any],
        denied_line: dict[str, Any],
        ncd_docs: list[dict[str, Any]],
        temperature: float,
    ) -> NCDAnalysisResult:
        docs = [compact_cms_doc(doc, "NCD") for doc in ncd_docs]
        payload = {
            "service_line": service_line,
            "denied_line": denied_line,
            "ncd_documents": docs,
        }
        return await self._structured_call(
            system_prompt=_NCD_SYSTEM_PROMPT,
            payload=payload,
            output_model=NCDAnalysisResult,
            temperature=temperature,
        )

    async def _analyze_lcd_articles(
        self,
        *,
        service_line: dict[str, Any],
        denied_line: dict[str, Any],
        lcd_docs: list[dict[str, Any]],
        article_docs: list[dict[str, Any]],
        temperature: float,
    ) -> LCDArticleAnalysisResult:
        docs = [compact_cms_doc(doc, "LCD") for doc in lcd_docs]
        docs.extend(compact_cms_doc(doc, "Article") for doc in article_docs)
        payload = {
            "service_line": service_line,
            "denied_line": denied_line,
            "lcd_article_documents": docs,
        }
        return await self._structured_call(
            system_prompt=_LCD_ARTICLE_SYSTEM_PROMPT,
            payload=payload,
            output_model=LCDArticleAnalysisResult,
            temperature=temperature,
        )

    def _make_final_decision(
        self,
        *,
        denied_line: dict[str, Any],
        ncd_result: NCDAnalysisResult,
        lcd_article_result: LCDArticleAnalysisResult | None,
        collection_errors: list[dict[str, Any]],
        document_counts: dict[str, int],
    ) -> MedicarePolicyLineResult:
        final = _deterministic_final_decision(
            denied_line=denied_line,
            ncd_result=ncd_result,
            lcd_article_result=lcd_article_result,
            collection_errors=collection_errors,
            document_counts=document_counts,
        )
        return final

    async def _structured_call(
        self,
        *,
        system_prompt: str,
        payload: dict[str, Any],
        output_model: type[BaseModel],
        temperature: float,
    ) -> Any:
        messages = [
            ChatMessage.from_system(system_prompt.strip()),
            ChatMessage.from_user(json.dumps(payload, ensure_ascii=False)),
        ]
        return await run_pydantic_chat_async(
            generator=self.llm_generator,
            messages=messages,
            output_model=output_model,
            temperature=temperature,
            max_tokens=self.max_tokens,
        )


def _empty_ncd_result(*, local_docs_available: bool) -> NCDAnalysisResult:
    return NCDAnalysisResult(
        matched="no",
        document_id=None,
        document_title=None,
        coverage_effect="not_addressed",
        decisive=False,
        need_lcd_article=local_docs_available,
        need_payer_policy=not local_docs_available,
        missing_facts=["CMS NCD document match"],
        evidence=[],
        rationale="No service-date-applicable CMS NCD documents were collected.",
    )


def _empty_lcd_article_result() -> LCDArticleAnalysisResult:
    return LCDArticleAnalysisResult(
        matched="no",
        document_id=None,
        document_title=None,
        coverage_effect="not_addressed",
        decisive=False,
        need_payer_policy=True,
        missing_facts=["CMS LCD/article document match"],
        evidence=[],
        rationale=(
            "NCD analysis required LCD/article review, but no "
            "service-date-applicable CMS LCD or article documents were collected."
        ),
    )


def _no_cms_evidence_result(
    *,
    denied_line: dict[str, Any],
    collection_errors: list[dict[str, Any]],
    document_counts: dict[str, int],
) -> MedicarePolicyLineResult:
    ncd_result = _empty_ncd_result(local_docs_available=False)
    return MedicarePolicyLineResult(
        final_decision="need_payer_policy",
        route="payer_policy",
        rationale=(
            "No service-date-applicable CMS article, LCD, or NCD documents matched "
            "the denied service line."
        ),
        evidence=[],
        missing_facts=[
            "CMS article match",
            *ncd_result.missing_facts,
        ],
        denied_line=denied_line,
        ncd_result=ncd_result,
        lcd_article_result=None,
        collection_errors=collection_errors,
        document_counts=document_counts,
    )


def _deterministic_final_decision(
    *,
    denied_line: dict[str, Any],
    ncd_result: NCDAnalysisResult,
    lcd_article_result: LCDArticleAnalysisResult | None,
    collection_errors: list[dict[str, Any]],
    document_counts: dict[str, int],
) -> MedicarePolicyLineResult:
    if ncd_result.decisive and ncd_result.coverage_effect in {
        "covered",
        "non_covered",
    }:
        decision = (
            "medicare_rule_supports_appeal"
            if ncd_result.coverage_effect == "covered"
            else "medicare_rule_supports_denial"
        )
        return MedicarePolicyLineResult(
            final_decision=decision,
            route="ncd",
            rationale=ncd_result.rationale,
            evidence=ncd_result.evidence,
            missing_facts=ncd_result.missing_facts,
            denied_line=denied_line,
            ncd_result=ncd_result,
            lcd_article_result=lcd_article_result,
            collection_errors=collection_errors,
            document_counts=document_counts,
        )

    if (
        lcd_article_result
        and lcd_article_result.decisive
        and lcd_article_result.coverage_effect in {"covered", "non_covered"}
    ):
        decision = (
            "medicare_rule_supports_appeal"
            if lcd_article_result.coverage_effect == "covered"
            else "medicare_rule_supports_denial"
        )
        return MedicarePolicyLineResult(
            final_decision=decision,
            route="lcd_article",
            rationale=lcd_article_result.rationale,
            evidence=lcd_article_result.evidence,
            missing_facts=lcd_article_result.missing_facts,
            denied_line=denied_line,
            ncd_result=ncd_result,
            lcd_article_result=lcd_article_result,
            collection_errors=collection_errors,
            document_counts=document_counts,
        )

    if ncd_result.need_lcd_article and lcd_article_result is None:
        return MedicarePolicyLineResult(
            final_decision="need_lcd_article_analysis",
            route="lcd_article",
            rationale=(
                "NCD analysis requires LCD/article review before Medicare policy "
                "can decide this line."
            ),
            evidence=ncd_result.evidence,
            missing_facts=ncd_result.missing_facts,
            denied_line=denied_line,
            ncd_result=ncd_result,
            lcd_article_result=None,
            collection_errors=collection_errors,
            document_counts=document_counts,
        )

    need_payer_policy = ncd_result.need_payer_policy or (
        lcd_article_result.need_payer_policy if lcd_article_result else False
    )
    missing_facts = [
        *ncd_result.missing_facts,
        *(lcd_article_result.missing_facts if lcd_article_result else []),
    ]
    evidence = [
        *ncd_result.evidence,
        *(lcd_article_result.evidence if lcd_article_result else []),
    ][:8]
    if need_payer_policy or not missing_facts:
        return MedicarePolicyLineResult(
            final_decision="need_payer_policy",
            route="payer_policy",
            rationale=(
                "Medicare NCD/LCD/article documents did not decisively resolve "
                "the denied service line."
            ),
            evidence=evidence,
            missing_facts=missing_facts,
            denied_line=denied_line,
            ncd_result=ncd_result,
            lcd_article_result=lcd_article_result,
            collection_errors=collection_errors,
            document_counts=document_counts,
        )

    return MedicarePolicyLineResult(
        final_decision="ambiguous_human_review",
        route="payer_policy",
        rationale=(
            "Medicare policy review found unresolved missing facts that require "
            "human review."
        ),
        evidence=evidence,
        missing_facts=missing_facts,
        denied_line=denied_line,
        ncd_result=ncd_result,
        lcd_article_result=lcd_article_result,
        collection_errors=collection_errors,
        document_counts=document_counts,
    )


_NCD_SYSTEM_PROMPT = """
You analyze supplied NCD documents for one denied service line.

Return JSON only with this shape:
{
  "matched": "yes|no|ambiguous",
  "document_id": string|null,
  "document_title": string|null,
  "coverage_effect": "covered|non_covered|conditional|not_addressed|ambiguous",
  "decisive": boolean,
  "need_lcd_article": boolean,
  "need_payer_policy": boolean,
  "missing_facts": [string],
  "evidence": [string],
  "rationale": string
}

Rules:
- Use only supplied service_line, denied_line, and NCD documents.
- Do not invent clinical facts.
- Do not assume a document applies only because wording is similar.
- NCD is decisive only if it specifically governs the service line and gives a clear coverage effect.
- If NCD is absent, ambiguous, conditional, or requires implementation details, set need_lcd_article=true.
"""

_LCD_ARTICLE_SYSTEM_PROMPT = """
You analyze supplied LCD and Article documents for one denied service line.

Return JSON only with this shape:
{
  "matched": "yes|no|ambiguous",
  "document_id": string|null,
  "document_title": string|null,
  "coverage_effect": "covered|non_covered|conditional|implementation_only|not_addressed|ambiguous",
  "decisive": boolean,
  "need_payer_policy": boolean,
  "missing_facts": [string],
  "evidence": [string],
  "rationale": string
}

Rules:
- Use only supplied service_line, denied_line, LCD, and Article documents.
- Do not invent claim history, frequency, documentation, diagnosis support, or payer rules.
- LCD/Article can clarify coding, documentation, frequency, diagnosis support, and implementation rules.
- If Medicare local documents are no-match, ambiguous, or plan-specific, set need_payer_policy=true.
"""

_FINAL_SYSTEM_PROMPT = """
You make the final Medicare route decision for one denied service line.

Return JSON only with this shape:
{
  "final_decision": "route_to_other_agents|medicare_rule_supports_denial|medicare_rule_supports_appeal|need_lcd_article_analysis|need_payer_policy|ambiguous_human_review",
  "route": "other_agents|ncd|lcd_article|payer_policy",
  "rationale": string,
  "evidence": [string],
  "missing_facts": [string],
  "denied_line": null,
  "ncd_result": null,
  "lcd_article_result": null,
  "collection_errors": [],
  "document_counts": {}
}

Rules:
- DenialAnalyzer already classified the denial.
- Do not reclassify CARC/RARC.
- NCD has priority over LCD/Article.
- If NCD is decisive, use NCD.
- If NCD requires LCD/Article and LCD/Article was not analyzed, choose need_lcd_article_analysis.
- If Medicare documents do not decide the issue, choose need_payer_policy.
- If required facts are missing and payer policy cannot resolve them, choose ambiguous_human_review.
- Do not invent missing facts.
- Set denied_line, ncd_result, lcd_article_result, collection_errors, and document_counts to null/empty placeholders; the caller will populate them.
"""
