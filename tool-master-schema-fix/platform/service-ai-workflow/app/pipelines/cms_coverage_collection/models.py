"""Internal models for the CMS coverage collection pipeline."""

from typing import Any

from pydantic import BaseModel, Field


class CMSCollectionStats(BaseModel):
    """Counters emitted by one CMS coverage collection run."""

    states_processed: int = 0
    articles_written: int = 0
    code_lookup_written: int = 0
    documents_written: int = 0
    source_files: list[dict[str, Any]] = Field(default_factory=list)
    errors: int = 0


class CMSLocalCoverageArticle(BaseModel):
    """Local coverage article/state row retained for readiness and debugging."""

    article_id: str = Field(..., description="CMS article/document identifier.")
    article_version: str | None = Field(default=None)
    state_id: str | None = Field(default=None, description="CMS download state ID.")
    state_abbrev: str | None = Field(default=None)
    title: str | None = None
    status: str | None = None
    effective_date: str | None = Field(default=None)
    retirement_date: str | None = Field(default=None)
    run_id: str | None = None
    is_active: bool = False


class CMSArticleCodeLookup(BaseModel):
    """Precomputed CPT/HCPCS and ICD-10 lookup data for one article."""

    article_id: str
    article_version: str | None = None
    display_id: str | None = None
    title: str | None = None
    status: str | None = None
    effective_start: str | None = None
    effective_end: str | None = None
    state_abbrevs: list[str] = Field(default_factory=list)
    contractor_ids: list[str] = Field(default_factory=list)
    hcpcs_codes: list[str] = Field(default_factory=list)
    covered_icd10_codes: list[str] = Field(default_factory=list)
    noncovered_icd10_codes: list[str] = Field(default_factory=list)
    related_local_documents: list[dict[str, Any]] = Field(default_factory=list)
    related_ncd_documents: list[dict[str, Any]] = Field(default_factory=list)
    run_id: str | None = None
    is_active: bool = False


class CMSCoverageDocument(BaseModel):
    """Prompt-hydration document for matched article, LCD, or NCD records."""

    document_type: str = Field(..., description="'article', 'lcd', or 'ncd'.")
    document_id: str
    document_version: str | None = None
    document_display_id: str | None = None
    status: str | None = None
    effective_start: str | None = None
    effective_end: str | None = None
    title: str | None = None
    text: str = ""
    related_ncd_documents: list[dict[str, Any]] = Field(default_factory=list)
    run_id: str | None = None
    is_active: bool = False
