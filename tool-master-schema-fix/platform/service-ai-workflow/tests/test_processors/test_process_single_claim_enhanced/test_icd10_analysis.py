"""Tests for deterministic ICD-10 claim-time analysis."""

from datetime import date

import pytest

from app.pipelines.process_single_claim_enhanced.icd10.analyzer import (
    ClaimServiceDateOutOfRangeError,
    ICD10Analyzer,
    _build_summary,
    _candidate_matches_rule_target,
    _collect_submitted_codes,
    _evaluate_pair_rule,
    _has_shifted_7th_character_without_placeholder,
    fiscal_year_for_service_date,
    normalize_icd10_code,
    validate_service_date_year_window,
)
from app.pipelines.process_single_claim_enhanced.icd10.gateway import ICD10CorpusGateway
from app.pipelines.process_single_claim_enhanced.icd10.node import ICD10AnalysisNode
from app.pipelines.process_single_claim_enhanced.service_lines.formatting import (
    format_icd10_analysis,
)


class _FakeGateway:
    def __init__(self, *, codes=None, rules=None, notes=None):
        self.codes = codes or {}
        self.rules = rules or []
        self.notes = notes or {}

    async def has_active_corpus(self, **kwargs):
        return True

    async def fetch_codes(self, **kwargs):
        return self.codes

    async def fetch_rules(self, **kwargs):
        return self.rules

    async def fetch_notes(self, **kwargs):
        return self.notes


def test_normalize_icd10_code_and_fiscal_year_resolution():
    """Basic normalization and fiscal-year rollover should be deterministic."""
    assert normalize_icd10_code(" s72.401a ") == "S72401A"
    assert fiscal_year_for_service_date("2026-09-30") == "2026"
    assert fiscal_year_for_service_date("2026-10-01") == "2027"


def test_fiscal_year_for_service_date_requires_input():
    """Service date must be present for deterministic fiscal-year resolution."""
    with pytest.raises(ValueError, match="service_date is required"):
        fiscal_year_for_service_date(None)


def test_validate_service_date_year_window_allows_current_and_previous_year():
    """Claims in the current or previous calendar year remain eligible."""
    validate_service_date_year_window("2026-01-15", today=date(2026, 7, 15))
    validate_service_date_year_window("2025-12-31", today=date(2026, 7, 15))


@pytest.mark.parametrize("service_date", ["2024-12-31", "2023-01-01"])
def test_validate_service_date_year_window_rejects_old_dates(service_date):
    """Too-old service dates fail before ICD-10 lookup."""
    with pytest.raises(ClaimServiceDateOutOfRangeError):
        validate_service_date_year_window(service_date, today=date(2026, 7, 15))


@pytest.mark.parametrize("service_date", ["2027-01-01", "not-a-date"])
def test_validate_service_date_year_window_preserves_existing_non_old_behavior(
    service_date,
):
    """Future and malformed dates are left to the existing downstream behavior."""
    validate_service_date_year_window(service_date, today=date(2026, 7, 15))


@pytest.mark.asyncio
async def test_icd10_analyzer_reports_unknown_and_non_billable_codes():
    """Unknown and non-billable/header codes should produce blocking findings."""
    analyzer = ICD10Analyzer(
        gateway=_FakeGateway(
            codes={
                "A001": {
                    "code_normalized": "A001",
                    "is_billable": False,
                    "is_header": True,
                }
            }
        )
    )

    result = await analyzer.analyze_claim(
        service_date="2026-01-15",
        service_lines=[
            {
                "submission": {
                    "diagnosisCodes": [
                        {"code": "A00.1"},
                        {"code": "Z99.999"},
                    ]
                }
            }
        ],
    )

    issue_types = {finding.issue_type for finding in result.findings}
    assert result.fiscal_year == "2026"
    assert result.has_blocking_issue is True
    assert "non_billable_code" in issue_types
    assert "unknown_code" in issue_types


@pytest.mark.asyncio
async def test_icd10_analyzer_fails_fast_when_corpus_is_missing():
    """Missing active corpus should fail as a prerequisite error."""

    class _MissingCorpusGateway(_FakeGateway):
        async def has_active_corpus(self, **kwargs):
            return False

    analyzer = ICD10Analyzer(gateway=_MissingCorpusGateway())

    with pytest.raises(RuntimeError, match="icd10_collection pipeline first"):
        await analyzer.analyze_claim(
            service_date="2026-01-15",
            service_lines=[
                {
                    "submission": {
                        "diagnosisCodes": [{"code": "A00.1"}],
                    }
                }
            ],
        )


@pytest.mark.asyncio
async def test_icd10_analyzer_applies_7th_character_and_exclusion_rules():
    """Structured 7th-character and exclusion rules should surface findings."""
    analyzer = ICD10Analyzer(
        gateway=_FakeGateway(
            codes={
                "S72401B": {
                    "code_normalized": "S72401B",
                    "is_billable": True,
                    "is_header": False,
                },
                "M8445XA": {
                    "code_normalized": "M8445XA",
                    "is_billable": True,
                    "is_header": False,
                },
            },
            rules=[
                {
                    "rule_type": "requires_7th_character",
                    "anchor_code_normalized": "S72401",
                    "allowed_7th_characters": ["A", "D", "S"],
                    "requires_placeholder_x": False,
                    "note_id": "note-7th",
                },
                {
                    "rule_type": "exclusion",
                    "severity": "hard",
                    "anchor_code_normalized": "M8445",
                    "target_code_normalized": "S72401",
                    "note_id": "note-exclusion",
                },
            ],
            notes={
                "note-7th": {"note_id": "note-7th", "note_text": "Use 7th character."},
                "note-exclusion": {
                    "note_id": "note-exclusion",
                    "note_text": "Do not code with traumatic fracture.",
                },
            },
        )
    )

    result = await analyzer.analyze_claim(
        service_date="2026-01-15",
        service_lines=[
            {
                "submission": {
                    "diagnosisCodes": [
                        {"code": "S72.401B"},
                        {"code": "M84.45XA"},
                    ]
                }
            }
        ],
    )

    issue_types = {finding.issue_type for finding in result.findings}
    assert "invalid_7th_character" in issue_types
    assert "exclusion_conflict" in issue_types
    assert result.has_correctable_issue is True


@pytest.mark.asyncio
async def test_icd10_analyzer_reports_missing_placeholder_x_from_rule_contract():
    """Placeholder-X findings should come from the explicit rule contract."""
    analyzer = ICD10Analyzer(
        gateway=_FakeGateway(
            codes={
                "S4350A": {
                    "code_normalized": "S4350A",
                    "is_billable": True,
                    "is_header": False,
                }
            },
            rules=[
                {
                    "rule_type": "requires_7th_character",
                    "anchor_code_normalized": "S43",
                    "allowed_7th_characters": ["A", "D", "S"],
                    "requires_placeholder_x": True,
                    "placeholder_strategy": "pad_to_six_before_seventh",
                    "base_length_before_7th": 6,
                    "note_id": "note-7th",
                }
            ],
            notes={
                "note-7th": {"note_id": "note-7th", "note_text": "Use 7th character."}
            },
        )
    )

    result = await analyzer.analyze_claim(
        service_date="2026-01-15",
        service_lines=[{"submission": {"diagnosisCodes": [{"code": "S43.50A"}]}}],
    )

    assert [finding.issue_type for finding in result.findings] == [
        "missing_placeholder_x"
    ]
    assert result.has_correctable_issue is True


@pytest.mark.asyncio
async def test_icd10_analyzer_keeps_missing_7th_character_when_no_shifted_extension():
    """Short codes without a shifted allowed extension stay as missing-7th findings."""
    analyzer = ICD10Analyzer(
        gateway=_FakeGateway(
            codes={
                "S4350": {
                    "code_normalized": "S4350",
                    "is_billable": True,
                    "is_header": False,
                }
            },
            rules=[
                {
                    "rule_type": "requires_7th_character",
                    "anchor_code_normalized": "S43",
                    "allowed_7th_characters": ["A", "D", "S"],
                    "requires_placeholder_x": True,
                    "placeholder_strategy": "pad_to_six_before_seventh",
                    "base_length_before_7th": 6,
                    "note_id": "note-7th",
                }
            ],
            notes={
                "note-7th": {"note_id": "note-7th", "note_text": "Use 7th character."}
            },
        )
    )

    result = await analyzer.analyze_claim(
        service_date="2026-01-15",
        service_lines=[{"submission": {"diagnosisCodes": [{"code": "S43.50"}]}}],
    )

    assert [finding.issue_type for finding in result.findings] == [
        "missing_7th_character"
    ]


@pytest.mark.asyncio
async def test_icd10_analysis_node_wraps_analyzer_result():
    """The Haystack node should return the analyzer payload under icd10_analysis."""

    class _FakeAnalyzer:
        async def analyze_claim(self, **kwargs):
            assert kwargs["service_date"] == "2026-01-15"
            return {"summary": "ok"}

    node = ICD10AnalysisNode(analyzer=_FakeAnalyzer())
    out = await node.run_async(
        service_date="2026-01-15",
        service_lines=[],
    )
    assert out == {"icd10_analysis": {"summary": "ok"}}


def test_icd10_analysis_node_sync_variant_is_not_supported():
    """The node should reject sync execution explicitly."""
    node = ICD10AnalysisNode(analyzer=object())
    with pytest.raises(NotImplementedError, match="only supports async execution"):
        node.run(service_date="2026-01-15", service_lines=[])


def test_format_icd10_analysis_filters_to_line_relevant_findings():
    """Prompt formatting should keep only findings relevant to the current line."""
    rendered = format_icd10_analysis(
        icd10_analysis={
            "fiscal_year": "2026",
            "summary": "Deterministic summary.",
            "findings": [
                {
                    "normalized_code": "S72401A",
                    "severity": "error",
                    "issue_type": "missing_7th_character",
                    "message": "Relevant issue.",
                    "related_codes": [],
                },
                {
                    "normalized_code": "I10",
                    "severity": "warning",
                    "issue_type": "sequencing_additional_code_missing",
                    "message": "Unrelated issue.",
                    "related_codes": [],
                },
            ],
        },
        original_line={
            "submission": {"diagnosisCodes": [{"code": "S72.401A"}]},
        },
    )
    assert "Relevant issue." in rendered
    assert "Unrelated issue." not in rendered


def test_format_icd10_analysis_handles_no_analysis_and_no_relevant_findings():
    """Formatting should return stable fallback text for absent or irrelevant data."""
    assert (
        format_icd10_analysis(icd10_analysis=None, original_line=None)
        == "No deterministic ICD-10 analysis available."
    )

    rendered = format_icd10_analysis(
        icd10_analysis={
            "fiscal_year": "2026",
            "summary": "Deterministic summary.",
            "findings": [
                {
                    "normalized_code": "I10",
                    "severity": "warning",
                    "issue_type": "sequencing_additional_code_missing",
                    "message": "Unrelated issue.",
                    "related_codes": [],
                }
            ],
        },
        original_line={
            "submission": {"diagnosisCodes": [{"code": "S72.401A"}]},
        },
    )

    assert "Relevant deterministic findings: none" in rendered
    assert "Submitted line diagnosis codes: S72.401A" in rendered


def test_format_icd10_analysis_uses_related_codes_for_relevance():
    """Findings linked through related_codes should still render for the line."""
    rendered = format_icd10_analysis(
        icd10_analysis={
            "fiscal_year": "2026",
            "summary": "Deterministic summary.",
            "findings": [
                {
                    "normalized_code": "M8445XA",
                    "severity": "error",
                    "issue_type": "exclusion_conflict",
                    "message": "Conflict found.",
                    "related_codes": ["S72401A"],
                    "note_text": "Do not report together.",
                }
            ],
        },
        original_line={
            "submission": {"diagnosisCodes": [{"code": "S72.401A"}]},
        },
    )

    assert "Conflict found." in rendered
    assert "Note: Do not report together." in rendered


def test_collect_submitted_codes_deduplicates_and_ignores_invalid_entries():
    """Submitted-code collection should keep first-seen unique valid codes only."""
    collected = _collect_submitted_codes(
        [
            {
                "submission": {
                    "diagnosisCodes": [
                        {"code": "S72.401A"},
                        {"code": "s72.401a"},
                        {"other": "ignored"},
                        "ignored",
                    ]
                }
            },
            {"submission": {"diagnosisCodes": [{"code": "I10"}]}},
        ]
    )

    assert collected == ["S72.401A", "I10"]


def test_candidate_matches_rule_target_supports_prefix_and_range_matching():
    """Target matching should work for exact/prefix and normalized ranges."""
    assert _candidate_matches_rule_target(
        "S72401A",
        {"target_code_normalized": "S72401"},
    )
    assert _candidate_matches_rule_target(
        "A015",
        {
            "target_range_start_normalized": "A010",
            "target_range_end_normalized": "A019",
        },
    )
    assert not _candidate_matches_rule_target(
        "B015",
        {
            "target_range_start_normalized": "A010",
            "target_range_end_normalized": "A019",
        },
    )


def test_evaluate_pair_rule_covers_non_triggering_and_sequencing_paths():
    """Pair-rule evaluation should cover non-triggering and sequencing paths."""
    assert (
        _evaluate_pair_rule(
            submitted_code="S72.401A",
            normalized_code="S72401A",
            all_normalized_codes=["S72401A"],
            rule={"rule_type": "exclusion", "severity": "hard"},
            note=None,
        )
        == []
    )
    assert (
        _evaluate_pair_rule(
            submitted_code="S72.401A",
            normalized_code="S72401A",
            all_normalized_codes=["S72401A"],
            rule={"rule_type": "sequencing", "severity": "co_report"},
            note=None,
        )
        == []
    )

    primary_first = _evaluate_pair_rule(
        submitted_code="E11.9",
        normalized_code="E119",
        all_normalized_codes=["E119"],
        rule={"rule_type": "sequencing", "severity": "primary_first"},
        note={"note_id": "n1", "note_text": "Code first underlying condition."},
    )
    requires_additional = _evaluate_pair_rule(
        submitted_code="G63",
        normalized_code="G63",
        all_normalized_codes=["G63"],
        rule={"rule_type": "sequencing", "severity": "requires_additional_code"},
        note={"note_id": "n2", "note_text": "Use additional code."},
    )

    assert primary_first[0].issue_type == "sequencing_primary_first_missing"
    assert primary_first[0].note_id == "n1"
    assert requires_additional[0].issue_type == "sequencing_additional_code_missing"
    assert requires_additional[0].note_id == "n2"


def test_build_summary_reports_empty_and_non_empty_findings():
    """Summary helper should report both the empty and counted cases."""
    assert "No deterministic ICD-10 corpus issues detected" in _build_summary([])
    assert _build_summary(
        [
            type("Finding", (), {"severity": "error"})(),
            type("Finding", (), {"severity": "warning"})(),
        ]
    ) == (
        "Deterministic ICD-10 analysis found 1 error(s) and 1 warning(s) "
        "across the submitted diagnosis codes."
    )


def test_placeholder_shift_detection_is_conservative():
    """Placeholder-X helper should only trigger for explicit shifted-extension cases."""
    assert _has_shifted_7th_character_without_placeholder(
        normalized_code="S4350A",
        allowed_7th_characters=["A", "D", "S"],
        requires_placeholder_x=True,
        placeholder_strategy="pad_to_six_before_seventh",
        base_length_before_7th=6,
    )
    assert not _has_shifted_7th_character_without_placeholder(
        normalized_code="S4350",
        allowed_7th_characters=["A", "D", "S"],
        requires_placeholder_x=True,
        placeholder_strategy="pad_to_six_before_seventh",
        base_length_before_7th=6,
    )
    assert not _has_shifted_7th_character_without_placeholder(
        normalized_code="S4350A",
        allowed_7th_characters=["A", "D", "S"],
        requires_placeholder_x=False,
        placeholder_strategy="pad_to_six_before_seventh",
        base_length_before_7th=6,
    )
    assert not _has_shifted_7th_character_without_placeholder(
        normalized_code="S4350A",
        allowed_7th_characters=["A", "D", "S"],
        requires_placeholder_x=True,
        placeholder_strategy="none",
        base_length_before_7th=6,
    )


@pytest.mark.asyncio
async def test_icd10_gateway_builds_queries_and_handles_empty_inputs():
    """Gateway should short-circuit empty inputs and build active FY queries."""

    class _FakeDataClient:
        def __init__(self):
            self.calls = []

        async def search_docs(self, index, query_body):
            self.calls.append((index, query_body))
            if index == "icd10_codes":
                return {
                    "hits": {
                        "hits": [
                            {"_source": {"code_normalized": "S72401A", "foo": "bar"}},
                            {"_source": {}},
                        ]
                    }
                }
            if index == "icd10_rules":
                return {"hits": {"hits": [{"_source": {"rule_type": "exclusion"}}]}}
            return {
                "hits": {
                    "hits": [
                        {"_source": {"note_id": "n1", "note_text": "note"}},
                        {"_source": {}},
                    ]
                }
            }

    gateway = ICD10CorpusGateway(data_client=_FakeDataClient())

    assert await gateway.fetch_codes(fiscal_year="2026", normalized_codes=[]) == {}
    assert await gateway.fetch_rules(fiscal_year="2026", category3_values=[]) == []
    assert await gateway.fetch_notes(fiscal_year="2026", note_ids=[]) == {}

    codes = await gateway.fetch_codes(
        fiscal_year="2026",
        normalized_codes=["S72401A"],
    )
    rules = await gateway.fetch_rules(
        fiscal_year="2026",
        category3_values=["S72"],
        rule_types=["exclusion"],
    )
    notes = await gateway.fetch_notes(fiscal_year="2026", note_ids=["n1"])

    assert codes == {"S72401A": {"code_normalized": "S72401A", "foo": "bar"}}
    assert rules == [{"rule_type": "exclusion"}]
    assert notes == {"n1": {"note_id": "n1", "note_text": "note"}}

    _, codes_query = gateway.data_client.calls[0]
    assert {"term": {"fiscal_year": "2026"}} in codes_query["query"]["bool"]["filter"]
    assert {"term": {"is_active": True}} in codes_query["query"]["bool"]["filter"]
    assert {"terms": {"code_normalized": ["S72401A"]}} in codes_query["query"]["bool"][
        "filter"
    ]

    _, rules_query = gateway.data_client.calls[1]
    assert {"terms": {"category3": ["S72"]}} in rules_query["query"]["bool"]["filter"]
    assert {"terms": {"rule_type": ["exclusion"]}} in rules_query["query"]["bool"][
        "filter"
    ]

    _, notes_query = gateway.data_client.calls[2]
    assert {"terms": {"note_id": ["n1"]}} in notes_query["query"]["bool"]["filter"]


@pytest.mark.asyncio
async def test_icd10_gateway_has_active_corpus_uses_first_hit_presence():
    """Corpus existence should depend only on whether any hit is returned."""

    class _FakeDataClient:
        async def search_docs(self, index, query_body):
            if query_body["size"] == 1:
                return {"hits": {"hits": [{"_source": {"code_normalized": "A"}}]}}
            return {"hits": {"hits": []}}

    gateway = ICD10CorpusGateway(data_client=_FakeDataClient())
    assert await gateway.has_active_corpus(fiscal_year="2026") is True
