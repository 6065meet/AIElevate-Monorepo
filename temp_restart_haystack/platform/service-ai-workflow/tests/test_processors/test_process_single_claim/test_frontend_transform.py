"""Tests for the frontend transformation components and helpers."""

from datetime import datetime as _real_datetime
from datetime import timezone as _real_timezone
from types import SimpleNamespace

import pytest

import app.pipelines.process_single_claim.processors.frontend_transform as mod
from app.models.recommendation import Updated837


@pytest.fixture
def claim_document():
    """Return a minimal claim document shaped for FrontendTransformNode."""
    return {
        "org_id": "ORG1",
        "confidence_score": "0.75",
        "claim_id": "CLAIM-GUID-12345",
        "claim": {
            "claimIdNumber": "2338835",
            "createTimestamp": "2024-10-14 19:24:11",
            "modifyTimestamp": "2024-10-14 19:24:11",
            "loop2000b": {
                "payer": {"id": "38259", "name": "Smart Health PPO"},
                "patient": {
                    "address": "30 Street Dr.",
                    "dateOfBirth": "19640918",
                    "city": "Waco",
                    "country": "USA",
                    "firstName": "Johnald",
                    "id": "ASY923260507",
                    "lastName": "Goodnight",
                    "middleInitial": "Moon",
                    "sex": "M",
                },
            },
            "loop2300": {
                "renderingProvider": {
                    "firstName": "Smithie",
                    "lastName": "White",
                    "middleInitial": "A",
                    "providerId": "1639174337",
                }
            },
        },
        "misc": {
            "original_837": "ORIG837",
            "patient_encounter": [
                {
                    "enc_nbr": 4387194,
                    "checkin_datetime": "2024-10-08 15:45:23",
                    "checkout_datetime": "2024-10-09 08:09:56",
                }
            ],
        },
    }


@pytest.fixture
def working_memory():
    """Return working memory with one service line."""
    return {
        "service_lines": [
            {
                "submission": {
                    "referenceId": "SL1",
                    "serviceDate": "2024-10-08",
                    "procedureCode": "99214",
                    "procedureDescription": "Est Pt Visit, Office, Mod.",
                    "amountBilled": 140,
                    "diagnosisCodes": [
                        {"code": "I10", "description": "Hypertension"},
                        {"code": "E78.2", "description": "Hyperlipidemia"},
                    ],
                },
                "remittance": {
                    "status": "denial",
                    "allowedAmount": 0,
                    "paidAmount": 0,
                    "carcs": [{"code": "CO18", "description": "Duplicate"}],
                    "rarcs": [],
                    "createTimestamp": "2024-12-16 16:09:36",
                },
            }
        ],
        "service_date": "2024-10-08",
    }


def _freeze_module_datetime(monkeypatch, fixed_dt: _real_datetime):
    """Freeze module datetime.now while keeping strptime working."""

    class _FixedDatetime:
        """Shim datetime with fixed now() and real strptime()."""

        @staticmethod
        def now(tz=None):
            """Return the fixed current time."""
            return fixed_dt

        @staticmethod
        def fromisoformat(date_string: str):
            """Parse ISO strings using the real datetime implementation."""
            return _real_datetime.fromisoformat(date_string)

        @staticmethod
        def strptime(date_string: str, fmt: str):
            """Parse using the real datetime implementation."""
            return _real_datetime.strptime(date_string, fmt)

    monkeypatch.setattr(mod, "datetime", _FixedDatetime)


def _formatter_outputs_from_claim_document(claim_document):
    """Build frontend-transform inputs from claim-like fixture."""
    claim = claim_document["claim"]
    payer = claim.get("loop2000b", {}).get("payer", {})
    return {
        "organization_id": claim_document["org_id"],
        "claim_id_nbr": claim["claimIdNumber"],
        "payer_id": payer.get("id", ""),
        "payer_name": payer.get("name", ""),
        "patient_encounter": claim_document.get("misc", {}).get(
            "patient_encounter", [{}]
        )[0],
        "patient": claim.get("loop2000b", {}).get("patient", {}),
        "provider": claim.get("loop2300", {}).get("renderingProvider", {}),
        "original_837": claim_document.get("misc", {}).get("original_837", ""),
        "source_created_at": claim.get("createTimestamp", ""),
        "source_modified_at": claim.get("modifyTimestamp", ""),
        "source_claim_guid": claim_document.get("claim_id", ""),
    }


def test_frontend_transform_run_raises_not_implemented(claim_document, working_memory):
    """Raise NotImplementedError for sync run."""
    node = mod.FrontendTransformNode()
    with pytest.raises(NotImplementedError):
        node.run(
            frontend_context={
                **_formatter_outputs_from_claim_document(claim_document),
                "service_lines": working_memory["service_lines"],
            },
            frontend_recommendation={},
            enriched_service_line_data=[],
            updated_837={"updated_837": "same"},
        )


@pytest.mark.asyncio
async def test_frontend_transform_run_async_builds_output_with_same_updated_837(
    monkeypatch, claim_document, working_memory
):
    """Build frontend output and keep original 837 when updated_837 is 'same'."""
    fixed_dt = _real_datetime(2025, 1, 2, 3, 4, 5, tzinfo=_real_timezone.utc)
    _freeze_module_datetime(monkeypatch, fixed_dt)

    node = mod.FrontendTransformNode()
    out = await node.run_async(
        frontend_context={
            **_formatter_outputs_from_claim_document(claim_document),
            "service_lines": working_memory["service_lines"],
        },
        frontend_recommendation={"summary": "Do something.", "confidence_score": 0.75},
        enriched_service_line_data=[],
        updated_837=Updated837(updated_837="same"),
    )

    fe = out["frontend_output"]
    assert fe["id"] == "2338835"
    assert fe["organization_id"] == "ORG1"
    assert fe["status"] == "complete"
    assert fe["created_at"] == "2025-01-02T03:04:05Z"
    assert fe["updated_at"] == "2025-01-02T03:04:05Z"
    assert "execution_id" not in fe

    assert isinstance(fe["payer"], dict)
    assert fe["payer"]["id"] == "38259"

    assert fe["summary"] == "Do something."
    assert fe["recommendation"]["confidence_score"] == 0.75
    assert fe["recommendation"]["created_at"] == "2025-01-02T03:04:05Z"

    # When Updated837 == "same", code sets updated_837_str to original_837 and concatenates twice. # noqa
    assert fe["recommendation"]["x12_837"] == '"ORIG837ORIG837"'
    assert fe["service_totals"] == {
        "allowed_amount": 0,
        "billed_amount": 140,
        "denied_amount": 140,
        "paid_amount": 0,
        "potential_amount": 140,
    }

    # optional passthrough
    assert fe["source_created_at"] == "2024-10-14T19:24:11Z"
    assert fe["source_modified_at"] == "2024-10-14T19:24:11Z"
    assert fe["source_claim_guid"] == "CLAIM-GUID-12345"


@pytest.mark.asyncio
async def test_frontend_transform_includes_execution_id_from_context(
    monkeypatch, claim_document, working_memory
):
    """Frontend output should include the current execution_id when available."""
    fixed_dt = _real_datetime(2025, 1, 2, 3, 4, 5, tzinfo=_real_timezone.utc)
    _freeze_module_datetime(monkeypatch, fixed_dt)
    monkeypatch.setattr(
        mod.HaystackExecutionTracer,
        "get_context",
        staticmethod(lambda: SimpleNamespace(execution_id="exec-123")),
    )

    node = mod.FrontendTransformNode()
    out = await node.run_async(
        frontend_context={
            **_formatter_outputs_from_claim_document(claim_document),
            "service_lines": working_memory["service_lines"],
        },
        frontend_recommendation={"summary": "Do something.", "confidence_score": 0.75},
        enriched_service_line_data=[],
        updated_837=Updated837(updated_837="same"),
    )

    fe = out["frontend_output"]
    assert fe["execution_id"] == "exec-123"


@pytest.mark.asyncio
async def test_frontend_transform_omits_none_execution_id_in_context(
    monkeypatch, claim_document, working_memory
):
    """Explicit None execution_id should be omitted instead of serialized."""
    fixed_dt = _real_datetime(2025, 1, 2, 3, 4, 5, tzinfo=_real_timezone.utc)
    _freeze_module_datetime(monkeypatch, fixed_dt)
    monkeypatch.setattr(
        mod.HaystackExecutionTracer,
        "get_context",
        staticmethod(lambda: None),
    )

    node = mod.FrontendTransformNode()
    out = await node.run_async(
        frontend_context={
            **_formatter_outputs_from_claim_document(claim_document),
            "service_lines": working_memory["service_lines"],
            "execution_id": None,
        },
        frontend_recommendation={"summary": "Do something.", "confidence_score": 0.75},
        enriched_service_line_data=[],
        updated_837=Updated837(updated_837="same"),
    )

    fe = out["frontend_output"]
    assert "execution_id" not in fe


@pytest.mark.asyncio
async def test_frontend_transform_run_async_uses_model_dump_recommendation_and_updated_837_dict(  # noqa
    monkeypatch, claim_document, working_memory
):
    """Use frontend_recommendation.model_dump(), handle bad confidence, and apply updated_837 dict."""  # noqa
    fixed_dt = _real_datetime(2025, 2, 3, 4, 5, 6, tzinfo=_real_timezone.utc)
    _freeze_module_datetime(monkeypatch, fixed_dt)

    rec_model_like = SimpleNamespace(
        model_dump=lambda: {"summary": "From model_dump", "analysis": {"x": 1}}
    )

    node = mod.FrontendTransformNode()
    out = await node.run_async(
        frontend_context={
            **_formatter_outputs_from_claim_document(claim_document),
            "service_lines": working_memory["service_lines"],
        },
        frontend_recommendation=rec_model_like,
        enriched_service_line_data=[],
        updated_837={"updated_837": "NEW837"},
    )

    fe = out["frontend_output"]
    assert fe["created_at"] == "2025-02-03T04:05:06Z"
    assert fe["summary"] == "From model_dump"

    rec = fe["recommendation"]
    assert rec["confidence_score"] == 0.0
    assert rec["created_at"] == "2025-02-03T04:05:06Z"

    # non-"same" dict should produce ORIG837 + NEW837
    assert rec["x12_837"] == '"ORIG837NEW837"'


@pytest.mark.asyncio
async def test_frontend_transform_run_async_attaches_service_line_recommendations_by_id_and_fallback(  # noqa
    monkeypatch, claim_document
):
    """Attach recommendations only to denied services; match by ID first, fallback by procedure."""  # noqa
    fixed_dt = _real_datetime(2025, 3, 4, 5, 6, 7, tzinfo=_real_timezone.utc)
    _freeze_module_datetime(monkeypatch, fixed_dt)

    working_memory_multi = {
        "service_lines": [
            # denied; should match by id SL1
            {
                "submission": {
                    "referenceId": "SL1",
                    "serviceDate": "2024-10-08",
                    "procedureCode": "99214",
                    "procedureDescription": "Office visit",
                    "amountBilled": 100,
                    "diagnosisCodes": [{"code": "I10", "description": "HTN"}],
                },
                "remittance": {
                    "status": "denial",
                    "allowedAmount": 0,
                    "paidAmount": 0,
                    "carcs": [
                        {"code": "CO50", "description": "Not medically necessary"}
                    ],
                    "rarcs": [{"code": "M123", "description": "Extra"}],
                    "createTimestamp": "2024-12-16 16:09:36",
                },
            },
            # paid; should NOT get recommendation even if a rec exists
            {
                "submission": {
                    "referenceId": "SL2",
                    "serviceDate": "2024-10-08",
                    "procedureCode": "93000",
                    "procedureDescription": "ECG",
                    "amountBilled": 50,
                    "diagnosisCodes": [{"code": "R07.9", "description": "Chest pain"}],
                },
                "remittance": {
                    "status": "paid",
                    "allowedAmount": 40,
                    "paidAmount": 40,
                    "carcs": [],
                    "rarcs": [],
                    "createTimestamp": "2024-12-16 16:09:36",
                },
            },
            # denied; no id match, should fallback by procedure 11111
            {
                "submission": {
                    "referenceId": "SL3",
                    "serviceDate": "2024-10-08",
                    "procedureCode": "11111",
                    "procedureDescription": "Foo procedure",
                    "amountBilled": 80,
                    "diagnosisCodes": [{"code": "Z00.0", "description": "Exam"}],
                },
                "remittance": {
                    "status": "denial",
                    "allowedAmount": 0,
                    "paidAmount": 0,
                    "carcs": [{"code": "CO18", "description": "Duplicate"}],
                    "rarcs": [],
                    "createTimestamp": "2024-12-16 16:09:36",
                },
            },
        ]
    }

    rec_items = [
        # matches denied SL1 by stable id
        {
            "service_line_id": "SL1",
            "payment": {
                "allowed_amount": 0.0,
                "billed_amount": 100.0,
                "paid_amount": 0.0,
            },
            # Intentionally different from source procedure (99214) so this must
            # be matched by stable line id, not procedure fallback.
            "procedure": {"value": "99999"},
            "diagnosis": [{"value": "I10"}],
        },
        # would match SL2 by id, but SL2 is paid so should not attach
        {
            "service_line_id": "SL2",
            "payment": {
                "allowed_amount": 40.0,
                "billed_amount": 50.0,
                "paid_amount": 40.0,
            },
            "procedure": {"value": "93000"},
            "diagnosis": [{"value": "R07.9"}],
        },
        # fallback recommendation by procedure only (no service_line_id)
        {
            "payment": {
                "allowed_amount": 0.0,
                "billed_amount": 80.0,
                "paid_amount": 0.0,
            },
            "procedure": {"value": "11111"},
            "diagnosis": [{"value": "Z00.0"}],
        },
    ]

    node = mod.FrontendTransformNode()
    out = await node.run_async(
        frontend_context={
            **_formatter_outputs_from_claim_document(claim_document),
            "service_lines": working_memory_multi["service_lines"],
        },
        frontend_recommendation={"summary": "x"},
        enriched_service_line_data=rec_items,  # used as rec_items in map_to_services()
        updated_837=Updated837(updated_837="same"),
    )

    services = out["frontend_output"]["services"]
    assert {s["id"] for s in services} == {"SL1", "SL2", "SL3"}

    by_id = {s["id"]: s for s in services}

    assert "recommendation" in by_id["SL1"]  # matched by id
    assert by_id["SL1"]["recommendation"]["procedure"]["value"] == "99999"
    # ensure diagnosis normalization/citation injected by service_line_recommendations
    assert by_id["SL1"]["recommendation"]["diagnosis"][0]["type"] == "ICD-10"
    assert "citation" in by_id["SL1"]["recommendation"]["diagnosis"][0]

    assert "recommendation" not in by_id["SL2"]  # paid service never gets rec

    assert "recommendation" in by_id["SL3"]  # matched by fallback procedure
    assert by_id["SL3"]["recommendation"]["procedure"]["value"] == "11111"
    assert out["frontend_output"]["service_totals"] == {
        "allowed_amount": 40,
        "billed_amount": 230,
        "denied_amount": 180,
        "paid_amount": 40,
        "potential_amount": 180,
    }


def test_convert_date_format_supported_and_unsupported():
    """Cover all date parsing branches and fallback behavior."""
    assert mod.convert_date_format("20241008") == "2024-10-08T00:00:00Z"
    assert mod.convert_date_format("2024-10-08") == "2024-10-08T00:00:00Z"
    assert mod.convert_date_format("2024-10-08 15:45:23") == "2024-10-08T15:45:23Z"
    assert (
        mod.convert_date_format("2024-10-08 15:45:23.123456")
        == "2024-10-08T15:45:23.123456Z"
    )
    assert mod.convert_date_format("not-a-date") == "not-a-date"


def test_map_to_encounter_handles_missing_optional_dates():
    """When checkin/checkout missing, only id should be returned."""
    out = mod.map_to_encounter({"enc_nbr": 123})
    assert out == {"id": "123"}


def test_service_line_recommendations_skips_empty_recs_and_non_matching_services():
    """Cover skip branches: falsy rec_item, no adjustments, non-denial, no proc, no match."""  # noqa: E501
    services = [
        # no adjustments → skip
        {"procedure": {"value": "99214", "description": "Visit"}, "adjustments": []},
        # paid → skip (nature != denial)
        {
            "procedure": {"value": "99213", "description": "Low visit"},
            "adjustments": [{"nature": "paid-or-adjusted"}],
        },
        # denied but empty procedure value → skip
        {
            "procedure": {"value": "", "description": ""},
            "adjustments": [{"nature": "denial"}],
        },
        # denied with procedure but no matching rec → skip
        {
            "procedure": {"value": "UNMATCHED", "description": "No rec"},
            "adjustments": [{"nature": "denial"}],
        },
    ]
    rec_items = [
        None,  # falsy → skipped
        {"procedure": {"value": "99214"}, "payment": {}, "diagnosis": []},
    ]

    result = mod.service_line_recommendations(rec_items, services)
    assert all("recommendation" not in s for s in result)


def test_service_line_recommendations_grounds_description_from_source():
    """Procedure description is taken from source service data, not LLM rec_item."""
    services = [
        {
            "procedure": {"value": "G0506", "description": "Comprehensive Care Plan"},
            "adjustments": [{"nature": "denial"}],
        },
    ]
    rec_items = [
        {
            "procedure": {"value": "G0506", "description": "HALLUCINATED DESCRIPTION"},
            "payment": {"allowed_amount": 0, "billed_amount": 180.0, "paid_amount": 0},
            "diagnosis": [{"value": "Z99.9"}],
        },
    ]

    result = mod.service_line_recommendations(rec_items, services)
    rec = result[0]["recommendation"]
    assert rec["procedure"]["description"] == "Comprehensive Care Plan"
    assert rec["procedure"]["value"] == "G0506"
    assert rec["procedure"]["type"] == "CPT"
    assert rec["payment"]["potential_amount"] == 180.0


def test_map_to_adjustments_denial_vs_paid_builds_expected_shape():
    """Cover denial and non-denial branches of map_to_adjustments()."""
    denial_adj = {
        "status": "denial",
        "paidAmount": 0.0,
        "carcs": [{"code": "CO50", "description": "Denied"}],
        "rarcs": [{"code": "M1", "description": "More"}],
        "createTimestamp": "2024-12-16 16:09:36",
    }
    out_denial = mod.map_to_adjustments(denial_adj, denied=12.34)
    assert out_denial[0]["nature"] == "denial"
    assert out_denial[0]["amount"] == 12.34
    assert out_denial[0]["carc_code"] == "CO50"
    assert out_denial[0]["rarc_code"] == "M1"
    assert out_denial[0]["description"] == "Denied; More"

    paid_adj = {
        "status": "paid",
        "paidAmount": 99.0,
        "carcs": [],
        "rarcs": [],
        "createTimestamp": "2024-12-16 16:09:36",
    }
    out_paid = mod.map_to_adjustments(paid_adj, denied=0.0)
    assert out_paid[0]["nature"] == "paid-or-adjusted"
    assert out_paid[0]["amount"] == 99.0
    assert out_paid[0]["description"] == ""  # empty carcs/rarcs -> stripped to empty