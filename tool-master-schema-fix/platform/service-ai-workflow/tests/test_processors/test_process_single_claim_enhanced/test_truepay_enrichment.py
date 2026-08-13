"""Tests for optional TruePay enrichment helpers."""

import pytest

from app.pipelines.process_single_claim_enhanced.service_lines import (
    truepay_enrichment as enrichment_module,
)


class _FakeDataClient:
    def __init__(self, responses):
        self.responses = responses
        self.calls = []

    async def search_docs(self, index, query_body):
        self.calls.append({"index": index, "query_body": query_body})
        return self.responses.get(index, {}).pop(0)


@pytest.mark.asyncio
async def test_build_truepay_claim_enrichment_returns_empty_without_org_id():
    """Missing organization context should skip all lookups."""
    out = await enrichment_module.build_truepay_claim_enrichment(
        organization_id="",
        payer_external_id="123",
    )

    assert out.payer is None
    assert out.contract is None
    assert out.charges is None


@pytest.mark.asyncio
async def test_build_truepay_claim_enrichment_returns_empty_when_client_unavailable(
    monkeypatch,
):
    """Client acquisition failures should return empty enrichment safely."""

    def _raise_client_error():
        raise RuntimeError("client unavailable")

    monkeypatch.setattr(
        enrichment_module,
        "get_data_client_instance",
        _raise_client_error,
    )

    out = await enrichment_module.build_truepay_claim_enrichment(
        organization_id="org-1",
        payer_external_id="payer-ext-1",
    )

    assert out == enrichment_module.TruePayClaimEnrichment()


@pytest.mark.asyncio
async def test_build_truepay_claim_enrichment_external_id_happy_path(monkeypatch):
    """Enrichment should resolve payer, active contract, and charges in order."""
    fake_client = _FakeDataClient(
        responses={
            "truepay_payers": [
                {
                    "hits": {
                        "hits": [
                            {
                                "_id": "payer-1",
                                "_source": {
                                    "id": "payer-source-1",
                                    "external_payer_id": "payer-ext-1",
                                    "payer_name": "Acme Health",
                                },
                            }
                        ]
                    }
                }
            ],
            "truepay_contracts": [
                {
                    "hits": {
                        "hits": [
                            {
                                "_id": "contract-hit-1",
                                "_source": {
                                    "id": "contract-1",
                                    "contract_name": "Active Contract",
                                    "status": "active",
                                },
                            }
                        ]
                    }
                }
            ],
            "contract_standard_charges": [
                {
                    "hits": {
                        "hits": [
                            {
                                "_source": {
                                    "contract_id": "contract-1",
                                    "code": "99213",
                                    "code_type": "CPT",
                                    "plan_type": "commercial",
                                }
                            }
                        ]
                    }
                }
            ],
            "contract_modifiers": [
                {
                    "hits": {
                        "hits": [
                            {
                                "_source": {
                                    "contract_id": "contract-1",
                                    "modifier_code": "26",
                                    "payer_modifier_description": (
                                        "Professional component"
                                    ),
                                }
                            }
                        ]
                    }
                }
            ],
            "contract_provisions": [
                {
                    "hits": {
                        "hits": [
                            {
                                "_source": {
                                    "contract_id": "contract-1",
                                    "provision_type": "timely_filing",
                                    "provision_name": "Timely Filing",
                                    "threshold": "180 days",
                                }
                            }
                        ]
                    }
                }
            ],
        }
    )

    monkeypatch.setattr(
        enrichment_module,
        "get_data_client_instance",
        lambda: fake_client,
    )

    out = await enrichment_module.build_truepay_claim_enrichment(
        claim_id="claim-1",
        organization_id="org-1",
        payer_external_id="payer-ext-1",
        service_lines=[
            {
                "submission": {
                    "referenceId": "R1",
                    "procedureCode": "99213",
                    "modifiers": ["26"],
                    "amountBilled": 200,
                    "serviceDate": "2026-01-01",
                },
                "remittance": {
                    "status": "denial",
                    "allowedAmount": 150,
                    "paidAmount": 0,
                    "paymentDate": "2026-02-01",
                },
            }
        ],
        service_date="2026-01-01",
    )

    assert out.payer == {
        "truepay_payer_ids": ["payer-source-1"],
        "truepay_payer_id": "payer-source-1",
        "external_payer_id": "payer-ext-1",
        "payer_name": "Acme Health",
    }
    assert out.contract == {
        "id": "contract-1",
        "contract_name": "Active Contract",
        "status": "active",
    }
    assert out.charges == [
        {
            "contract_id": "contract-1",
            "code": "99213",
            "code_type": "CPT",
            "plan_type": "commercial",
        }
    ]
    assert out.has_matching_standard_charge is True
    assert out.modifiers_by_code == {
        "26": [
            {
                "contract_id": "contract-1",
                "modifier_code": "26",
                "payer_modifier_description": "Professional component",
            }
        ]
    }
    assert out.contract_provisions == [
        {
            "contract_id": "contract-1",
            "provision_type": "timely_filing",
            "provision_name": "Timely Filing",
            "threshold": "180 days",
        }
    ]
    assert out.general_provisions_analysis is not None
    assert out.general_provisions_analysis["contract_id"] == "contract-1"
    assert out.general_provisions_analysis["claim_id"] == "claim-1"
    assert out.general_provisions_analysis["deterministic"] is True
    assert (
        out.general_provisions_analysis["provision_findings"][0]["provision_type"]
        == "timely_filing"
    )

    assert [call["index"] for call in fake_client.calls] == [
        "truepay_payers",
        "truepay_contracts",
        "contract_standard_charges",
        "contract_modifiers",
        "contract_provisions",
    ]
    payer_query = fake_client.calls[0]["query_body"]["query"]["bool"]
    assert payer_query["minimum_should_match"] == 1
    assert {"term": {"external_payer_id": "payer-ext-1"}} in payer_query["should"]
    assert {"term": {"external_payer_id.keyword": "payer-ext-1"}} in payer_query[
        "should"
    ]
    assert {"term": {"external_payer_id": "payer-ext-1"}} in payer_query["should"]
    contract_filters = fake_client.calls[1]["query_body"]["query"]["bool"]["filter"]
    assert {"terms": {"payer_id": ["payer-source-1"]}} in contract_filters
    assert {
        "bool": {
            "should": [
                {"term": {"organization_ids": "org-1"}},
                {"term": {"organization_ids.keyword": "org-1"}},
                {"term": {"organization_ids": "org-1"}},
            ],
            "minimum_should_match": 1,
        }
    } in contract_filters


@pytest.mark.asyncio
async def test_build_truepay_claim_enrichment_returns_empty_when_external_id_misses(
    monkeypatch,
):
    """When external payer id misses, enrichment should no-op."""
    fake_client = _FakeDataClient(
        responses={
            "truepay_payers": [
                {"hits": {"hits": []}},
            ],
        }
    )

    monkeypatch.setattr(
        enrichment_module,
        "get_data_client_instance",
        lambda: fake_client,
    )

    out = await enrichment_module.build_truepay_claim_enrichment(
        organization_id="org-1",
        payer_external_id="missing-ext-id",
    )

    assert out.payer is None
    assert out.contract is None
    assert out.charges is None


@pytest.mark.asyncio
async def test_build_truepay_claim_enrichment_returns_payer_when_contract_missing(
    monkeypatch,
):
    """Payer resolution should still be returned when no active contract is found."""
    fake_client = _FakeDataClient(
        responses={
            "truepay_payers": [
                {
                    "hits": {
                        "hits": [
                            {
                                "_id": "payer-1",
                                "_source": {
                                    "id": "payer-source-1",
                                    "external_payer_id": "payer-ext-1",
                                    "payer_name": "Acme Health",
                                },
                            }
                        ]
                    }
                }
            ],
            "truepay_contracts": [{"hits": {"hits": []}}],
        }
    )

    monkeypatch.setattr(
        enrichment_module,
        "get_data_client_instance",
        lambda: fake_client,
    )

    out = await enrichment_module.build_truepay_claim_enrichment(
        organization_id="org-1",
        payer_external_id="payer-ext-1",
    )

    assert out.payer == {
        "truepay_payer_ids": ["payer-source-1"],
        "truepay_payer_id": "payer-source-1",
        "external_payer_id": "payer-ext-1",
        "payer_name": "Acme Health",
    }
    assert out.contract is None
    assert out.charges is None
    assert out.modifiers_by_code is None


def test_has_matching_standard_charge_requires_a_matching_claim_code():
    """A contract only matches when a claim code exists among its CPT/HCPCS rows."""
    charges = [
        {"code": "99487", "code_type": "CPT"},
        {"code": "Z00.00", "code_type": "ICD"},
    ]

    assert enrichment_module._has_matching_standard_charge(
        service_lines=[
            {"submission": {"procedureCode": "99490"}},
            {"submission": {"procedureCode": "99487AA"}},
        ],
        charges=charges,
    )
    assert not enrichment_module._has_matching_standard_charge(
        service_lines=[{"submission": {"procedureCode": "99490"}}],
        charges=charges,
    )


def test_build_truepay_line_enrichment_includes_all_contract_charges():
    """Line payload should include only matching CPT/HCPCS charge rows."""
    claim_enrichment = enrichment_module.TruePayClaimEnrichment(
        payer={"truepay_payer_id": "payer-1"},
        contract={
            "id": "contract-1",
            "contract_name": "Contract A",
            "status": "active",
        },
        charges=[
            {
                "code": "99213",
                "code_type": "CPT",
                "standard_charge_dollar": 100,
            },
            {
                "code": "99214",
                "code_type": "CPT",
                "standard_charge_dollar": 120,
            },
            {
                "code": "99213",
                "code_type": "ICD",
                "standard_charge_dollar": 999,
            },
        ],
    )

    out = enrichment_module.build_truepay_line_enrichment(
        claim_enrichment=claim_enrichment,
        original_service_line={
            "submission": {
                "procedureCode": "99213AA",
            }
        },
    )

    assert out == {
        "payer": {"truepay_payer_id": "payer-1"},
        "contract": {
            "id": "contract-1",
            "contract_name": "Contract A",
            "status": "active",
        },
        "procedure_code": "99213",
        "standard_charges": [
            {"code": "99213", "code_type": "CPT", "standard_charge_dollar": 100}
        ],
        "modifier_analysis": {
            "modifier_submitted": None,
            "modifier_in_contract": False,
            "coding_layer": "not_applicable",
            "payment_layer": "no_impact",
            "modifier_confidence": "high",
            "modifier_required_but_missing": False,
            "suggested_modifier": None,
            "reasoning": "No submitted modifier and no modifier requirement inferred.",
        },
        "contract_provisions": [],
        "general_provisions_analysis": {},
    }


def test_build_truepay_line_enrichment_includes_claim_level_provisions_only():
    """Claim-level provisions should still be attached even without charge matches."""
    claim_enrichment = enrichment_module.TruePayClaimEnrichment(
        payer={"truepay_payer_id": "payer-1"},
        contract={
            "id": "contract-1",
            "contract_name": "Contract A",
            "status": "active",
        },
        charges=[
            {
                "code": "99214",
                "code_type": "CPT",
                "standard_charge_dollar": 120,
            }
        ],
        contract_provisions=[
            {
                "contract_id": "contract-1",
                "provision_type": "underpayment_appeal",
                "threshold": "180 days",
            }
        ],
        general_provisions_analysis={
            "overall_compliance": "compliant",
            "provision_findings": [
                {"provision_type": "underpayment_appeal", "triggered": True}
            ],
        },
    )

    out = enrichment_module.build_truepay_line_enrichment(
        claim_enrichment=claim_enrichment,
        original_service_line={
            "submission": {
                "procedureCode": "99213AA",
            }
        },
    )

    assert out == {
        "payer": {"truepay_payer_id": "payer-1"},
        "contract": {
            "id": "contract-1",
            "contract_name": "Contract A",
            "status": "active",
        },
        "procedure_code": "99213",
        "standard_charges": [],
        "contract_provisions": [
            {
                "contract_id": "contract-1",
                "provision_type": "underpayment_appeal",
                "threshold": "180 days",
            }
        ],
        "general_provisions_analysis": {
            "overall_compliance": "compliant",
            "provision_findings": [
                {"provision_type": "underpayment_appeal", "triggered": True}
            ],
        },
    }


def test_build_truepay_line_enrichment_returns_none_when_no_matching_code():
    """Line enrichment should no-op when no charge rows match line code/type."""
    claim_enrichment = enrichment_module.TruePayClaimEnrichment(
        payer={"truepay_payer_id": "payer-1"},
        contract={
            "id": "contract-1",
            "contract_name": "Contract A",
            "status": "active",
        },
        charges=[
            {
                "code": "99214",
                "code_type": "CPT",
                "standard_charge_dollar": 120,
            }
        ],
    )

    out = enrichment_module.build_truepay_line_enrichment(
        claim_enrichment=claim_enrichment,
        original_service_line={
            "submission": {
                "procedureCode": "99213AA",
            }
        },
    )

    assert out is None


def test_build_truepay_line_enrichment_includes_modifier_analysis_when_submitted():
    """Line enrichment should include deterministic modifier analysis when present."""
    claim_enrichment = enrichment_module.TruePayClaimEnrichment(
        payer={"truepay_payer_id": "payer-1"},
        contract={
            "id": "contract-1",
            "contract_name": "Contract A",
            "status": "active",
        },
        charges=[
            {
                "code": "99213",
                "code_type": "CPT",
                "methodology": "fee_schedule",
                "modifiers": "26",
                "standard_charge_dollar": 100,
            }
        ],
        modifiers_by_code={
            "26": [
                {
                    "modifier_code": "26",
                    "payer_modifier_description": "Professional component",
                }
            ]
        },
    )

    out = enrichment_module.build_truepay_line_enrichment(
        claim_enrichment=claim_enrichment,
        original_service_line={
            "submission": {
                "procedureCode": "99213",
                "modifiers": ["26"],
            }
        },
    )

    assert out is not None
    assert out["modifier_analysis"] == {
        "modifier_submitted": "26",
        "modifier_in_contract": True,
        "coding_layer": "valid",
        "payment_layer": "rate_change",
        "modifier_confidence": "high",
        "modifier_required_but_missing": False,
        "suggested_modifier": None,
        "reasoning": "Submitted modifier is supported by contract rows.",
    }


def test_build_truepay_line_enrichment_flags_suggested_modifier_when_missing():
    """Line enrichment should suggest a contract modifier when none is submitted."""
    claim_enrichment = enrichment_module.TruePayClaimEnrichment(
        payer={"truepay_payer_id": "payer-1"},
        contract={
            "id": "contract-1",
            "contract_name": "Contract A",
            "status": "active",
        },
        charges=[
            {
                "code": "99213",
                "code_type": "CPT",
                "methodology": "fee_schedule",
                "modifiers": "TC",
                "standard_charge_dollar": 150,
            }
        ],
    )

    out = enrichment_module.build_truepay_line_enrichment(
        claim_enrichment=claim_enrichment,
        original_service_line={
            "submission": {
                "procedureCode": "99213",
            }
        },
    )

    assert out is not None
    assert out["modifier_analysis"] == {
        "modifier_submitted": None,
        "modifier_in_contract": False,
        "coding_layer": "missing_required",
        "payment_layer": "unknown",
        "modifier_confidence": "high",
        "modifier_required_but_missing": True,
        "suggested_modifier": "TC",
        "reasoning": (
            "Matched contract charge rows suggest a modifier should be "
            "submitted for adjudication."
        ),
    }


def test_build_truepay_line_enrichment_marks_not_applicable():
    """No submitted modifier and no inferred requirement should be not_applicable."""
    claim_enrichment = enrichment_module.TruePayClaimEnrichment(
        payer={"truepay_payer_id": "payer-1"},
        contract={
            "id": "contract-1",
            "contract_name": "Contract A",
            "status": "active",
        },
        charges=[
            {
                "code": "99213",
                "code_type": "CPT",
                "methodology": "fee_schedule",
                "standard_charge_dollar": 100,
            }
        ],
    )

    out = enrichment_module.build_truepay_line_enrichment(
        claim_enrichment=claim_enrichment,
        original_service_line={
            "submission": {
                "procedureCode": "99213",
            }
        },
    )

    assert out is not None
    assert out["modifier_analysis"] == {
        "modifier_submitted": None,
        "modifier_in_contract": False,
        "coding_layer": "not_applicable",
        "payment_layer": "no_impact",
        "modifier_confidence": "high",
        "modifier_required_but_missing": False,
        "suggested_modifier": None,
        "reasoning": "No submitted modifier and no modifier requirement inferred.",
    }


@pytest.mark.asyncio
async def test_resolve_contract_modifiers_for_codes_filters_invalid_hits(monkeypatch):
    """Modifier lookup should ignore malformed hits and empty modifier codes."""

    class _Client:
        async def search_docs(self, index, query_body):
            return {
                "hits": {
                    "hits": [
                        "bad-hit",
                        {"_source": "bad-source"},
                        {"_source": {"modifier_code": ""}},
                        {"_source": {"modifier_code": " 26 ", "foo": "bar"}},
                    ]
                }
            }

    out = await enrichment_module._resolve_contract_modifiers_for_codes(
        data_client=_Client(),
        contract_id="contract-1",
        modifier_codes=["26"],
    )

    assert out == {"26": [{"modifier_code": " 26 ", "foo": "bar"}]}


@pytest.mark.asyncio
async def test_resolve_contract_modifiers_for_codes_returns_empty_on_error():
    """Modifier lookup failures should be swallowed and return empty mapping."""

    class _Client:
        async def search_docs(self, index, query_body):
            raise RuntimeError("lookup failed")

    out = await enrichment_module._resolve_contract_modifiers_for_codes(
        data_client=_Client(),
        contract_id="contract-1",
        modifier_codes=["26"],
    )

    assert out == {}


def test_normalize_codes_and_first_hit_and_classification_variants():
    """Exercise helper branches used by modifier ranking/classification."""
    assert enrichment_module._normalize_modifier_codes(None) == []
    assert enrichment_module._normalize_modifier_codes("26; tc|59") == [
        "26",
        "TC",
        "59",
    ]
    assert enrichment_module._normalize_modifier_codes(
        ["26", {"code": "tc"}, "26"]
    ) == ["26", "TC"]
    assert enrichment_module._normalize_modifier_codes({"modifier": "xu"}) == ["XU"]
    assert enrichment_module._normalize_modifier_codes(123) == []

    assert enrichment_module._first_hit(None) is None
    assert enrichment_module._first_hit({"hits": {"hits": []}}) is None
    assert enrichment_module._first_hit({"hits": {"hits": ["bad"]}}) is None
    assert enrichment_module._first_hit({"hits": {"hits": [{"ok": 1}]}}) == {"ok": 1}

    assert (
        enrichment_module._classify_payment_layer(
            submitted_modifiers=[],
            contract_rows=[],
            fallback_rows=[{"modifier_description": "distinct procedural"}],
        )
        == "edit_bypass"
    )
    assert (
        enrichment_module._classify_payment_layer(
            submitted_modifiers=[],
            contract_rows=[],
            fallback_rows=[{"payer_modifier_description": "informational only"}],
        )
        == "informational"
    )
    assert (
        enrichment_module._classify_payment_layer(
            submitted_modifiers=[],
            contract_rows=[],
            fallback_rows=[{"methodology": "flat additive logic"}],
        )
        == "no_impact"
    )


@pytest.mark.asyncio
async def test_lookup_helpers_cover_early_return_and_exception_paths():
    """Exercise non-blocking early returns and exception fallback branches."""

    class _FailingClient:
        async def search_docs(self, index, query_body):
            raise RuntimeError("boom")

    assert (
        await enrichment_module._resolve_truepay_payer(
            data_client=_FailingClient(),
            payer_external_id="",
        )
        is None
    )
    assert (
        await enrichment_module._resolve_truepay_payer(
            data_client=_FailingClient(),
            payer_external_id="payer-ext-1",
        )
        is None
    )

    assert (
        await enrichment_module._resolve_active_contract(
            data_client=_FailingClient(),
            truepay_payer_ids=[],
            organization_id="org-1",
        )
        is None
    )
    assert (
        await enrichment_module._resolve_active_contract(
            data_client=_FailingClient(),
            truepay_payer_ids=["payer-1"],
            organization_id="org-1",
        )
        is None
    )

    assert (
        await enrichment_module._resolve_contract_charges(
            data_client=_FailingClient(),
            contract_id="",
        )
        == []
    )
    assert (
        await enrichment_module._resolve_contract_charges(
            data_client=_FailingClient(),
            contract_id="contract-1",
        )
        == []
    )

    assert (
        await enrichment_module._resolve_contract_modifiers_for_codes(
            data_client=_FailingClient(),
            contract_id="contract-1",
            modifier_codes=[],
        )
        == {}
    )

    assert (
        await enrichment_module._resolve_contract_provisions(
            data_client=_FailingClient(),
            contract_id="",
        )
        == []
    )
    assert (
        await enrichment_module._resolve_contract_provisions(
            data_client=_FailingClient(),
            contract_id="contract-1",
        )
        == []
    )


def test_classify_payment_layer_remaining_branches():
    """Cover remaining payment-layer classifications for deterministic modifiers."""
    assert (
        enrichment_module._classify_payment_layer(
            submitted_modifiers=["59"],
            contract_rows=[],
            fallback_rows=[],
        )
        == "edit_bypass"
    )
    assert (
        enrichment_module._classify_payment_layer(
            submitted_modifiers=["GY"],
            contract_rows=[],
            fallback_rows=[],
        )
        == "informational"
    )
    assert (
        enrichment_module._classify_payment_layer(
            submitted_modifiers=[],
            contract_rows=[],
            fallback_rows=[],
        )
        == "unknown"
    )
    assert (
        enrichment_module._classify_payment_layer(
            submitted_modifiers=[],
            contract_rows=[{"methodology": "reimbursement adjustment"}],
            fallback_rows=[],
        )
        == "rate_change"
    )
