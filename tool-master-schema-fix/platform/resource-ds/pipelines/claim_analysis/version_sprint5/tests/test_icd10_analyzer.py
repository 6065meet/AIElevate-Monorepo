import pytest
from unittest.mock import MagicMock, patch
from components.icd10_analyzer.component import ICD10Analyzer
from components.icd10_analyzer.models import FindingSeverity, FindingType


@pytest.fixture
def icd10_analyzer():
    with patch("components.icd10_analyzer.component.LLMClientServiceAI"), patch(
        "components.icd10_analyzer.component.ICD10ESClient"
    ):
        analyzer = ICD10Analyzer()
        yield analyzer


def test_resolve_fiscal_year():
    from utils.icd10_utils import resolve_fiscal_year

    assert resolve_fiscal_year("2026-01-14") == "2026"
    assert resolve_fiscal_year("2025-10-01") == "2026"
    assert resolve_fiscal_year("2025-09-30") == "2025"


def test_icd10_analyzer_invalid_code(icd10_analyzer):
    # Mock ES client responses
    icd10_analyzer.es_client.fetch_codes.return_value = []
    icd10_analyzer.es_client.fetch_rules.return_value = []
    icd10_analyzer.es_client.fetch_notes.return_value = []

    # Mock LLM response
    mock_summary = MagicMock()
    mock_summary.agent_summary = "Code INVALID is not a valid ICD-10-CM code."
    icd10_analyzer.llm_client.generate_structured_output.return_value = mock_summary

    result = icd10_analyzer.run(
        date_of_service="2026-01-14", submitted_icd10_codes=["INVALID"], claim_id="123"
    )

    analysis = result["analysis_result"]
    assert analysis.overall_risk == FindingSeverity.DENY
    assert len(analysis.findings) == 1
    assert analysis.findings[0].finding_type == FindingType.INVALID_CODE


def test_icd10_analyzer_specificity_warning(icd10_analyzer):
    # Mock ES client responses: E11 is a non-billable header
    icd10_analyzer.es_client.fetch_codes.return_value = [
        {"code": "E11", "is_billable": False, "description": "Type 2 diabetes mellitus"}
    ]
    icd10_analyzer.es_client.fetch_rules.return_value = []
    icd10_analyzer.es_client.fetch_notes.return_value = []

    # Mock LLM response
    mock_summary = MagicMock()
    mock_summary.agent_summary = "Code E11 is a non-billable header."
    icd10_analyzer.llm_client.generate_structured_output.return_value = mock_summary

    result = icd10_analyzer.run(
        date_of_service="2026-01-14", submitted_icd10_codes=["E11"], claim_id="123"
    )

    analysis = result["analysis_result"]
    assert analysis.overall_risk == FindingSeverity.WARN
    assert any(
        f.finding_type == FindingType.SPECIFICITY_WARNING for f in analysis.findings
    )


def test_icd10_analyzer_format_error_missing_x(icd10_analyzer):
    # Mock ES client responses: S43.50A is missing placeholder X and has only 6 chars
    icd10_analyzer.es_client.fetch_codes.return_value = [
        {
            "code": "S4350A",
            "is_billable": True,
            "description": "Sprain of right shoulder joint, initial encounter",
        }
    ]
    icd10_analyzer.es_client.fetch_rules.return_value = [
        {
            "category3": "S43",
            "rule_type": "requires_7th_char",
            "requires_7th": True,
            "rule_id": "R_S43_7TH",
            "note_id": "N_S43_7TH",
        }
    ]
    icd10_analyzer.es_client.fetch_notes.return_value = [
        {
            "note_id": "N_S43_7TH",
            "note_text": "Category S43 requires a 7th character and placeholder X if needed.",
        }
    ]

    # Mock LLM response
    mock_summary = MagicMock()
    mock_summary.agent_summary = "Code S43.50A is missing placeholder X."
    icd10_analyzer.llm_client.generate_structured_output.return_value = mock_summary

    # Note: component.py clean_code = code.replace(".", "").upper()
    # "S43.50A" -> "S4350A" (6 chars)
    result = icd10_analyzer.run(
        date_of_service="2026-01-14", submitted_icd10_codes=["S43.50A"], claim_id="123"
    )

    analysis = result["analysis_result"]
    assert analysis.overall_risk == FindingSeverity.DENY
    assert any(f.finding_type == FindingType.FORMAT_ERROR for f in analysis.findings)
    assert len(analysis.explanations) == 1
    assert analysis.explanations[0].note_id == "N_S43_7TH"


def test_icd10_analyzer_excludes1(icd10_analyzer):
    # Mock ES client responses: F45.8 and G47.63 Excludes1
    icd10_analyzer.es_client.fetch_codes.return_value = [
        {"code": "F458", "is_billable": True, "description": "Other somatoform disorders"},
        {"code": "G4763", "is_billable": True, "description": "Sleep related bruxism"},
    ]
    icd10_analyzer.es_client.fetch_rules.return_value = [
        {
            # Exclusion rules have from_scope (anchor_code), not category3
            "from_scope": "F45",
            "rule_type": "exclusion",
            "exclusion_kind": "excludes1",
            "to_code": "G4763",
            "rule_id": "R_F45_EXC1",
            "note_id": "N_F45_EXC1",
        }
    ]
    icd10_analyzer.es_client.fetch_notes.return_value = [
        {"note_id": "N_F45_EXC1", "note_text": "F45 excludes G47.63"}
    ]

    # Mock LLM response
    mock_summary = MagicMock()
    mock_summary.agent_summary = "Excludes1 violation between F45.8 and G47.63."
    icd10_analyzer.llm_client.generate_structured_output.return_value = mock_summary

    result = icd10_analyzer.run(
        date_of_service="2026-01-14",
        submitted_icd10_codes=["F45.8", "G47.63"],
        claim_id="123",
    )

    analysis = result["analysis_result"]
    assert analysis.overall_risk == FindingSeverity.DENY
    assert any(f.finding_type == FindingType.EXCLUDES1 for f in analysis.findings)
