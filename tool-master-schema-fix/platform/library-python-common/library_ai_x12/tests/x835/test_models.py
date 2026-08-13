"""Tests for the pydantic master_schema output of the 835 parser.

Requires the ``pydantic`` extra (``library-ai-x12[pydantic]``). Fixtures are the
same real payer 835s used by ``test_parse.py``; here we assert the mapping onto
the generated master_schema models (full :class:`MasterSchema` and the
individual entities).
"""

from datetime import date
from pathlib import Path

from library_ai_x12.x835.parse.models import (
    CARC,
    RARC,
    Claim,
    MasterSchema,
    ServiceLine,
    ServiceLineRemittance,
    parse_835_to_claims,
    parse_835_to_master_schemas,
    to_carc,
    to_master_schema,
    to_rarc,
    to_service_line,
    to_service_line_remittance,
)

FIXTURES = Path(__file__).parent / "fixtures"


def _load(name: str) -> str:
    return (FIXTURES / name).read_text()


def _uhc_claim1() -> dict:
    from library_ai_x12.x835.parse import parse_835

    return parse_835(_load("uhc_paid_multiline.835"))[0]["claims"][0]


class TestMasterSchemaOutput:
    """parse_835_to_master_schemas -> one MasterSchema per claim."""

    def test_one_master_schema_per_claim(self):
        """Both UHC claims become MasterSchema instances."""
        schemas = parse_835_to_master_schemas(_load("uhc_paid_multiline.835"))
        assert len(schemas) == 2
        assert all(isinstance(s, MasterSchema) for s in schemas)

    def test_claim_fields_mapped(self):
        """CLP fields map onto the nested Claim (via aliases)."""
        schema = parse_835_to_master_schemas(_load("uhc_paid_multiline.835"))[0]
        assert schema.claim_id == "001-18573-358"
        # Top-level status is a pipeline status ("completed"/"failed"), not a
        # claim status -- left unset so it never collides with that vocabulary.
        assert schema.status is None
        claim = schema.claim
        assert isinstance(claim, Claim)
        assert claim.claim_id_number == "001-18573-358"
        assert claim.total_claim_charge_amount == 341.28
        assert claim.claim_payment_amount == 88.92
        assert claim.patient_responsibility_amount == 105.26
        assert claim.payer_claim_control_number == "ATL2819897200"

    def test_create_timestamp_is_production_date(self):
        """Claim createTimestamp carries the 835 production date."""
        schema = parse_835_to_master_schemas(_load("uhc_paid_multiline.835"))[0]
        assert schema.claim.create_timestamp == "20210201"


class TestServiceLineRemittanceOutput:
    """SVC/CAS/LQ/AMT map onto ServiceLineRemittance + CARC/RARC."""

    def test_remittance_amounts_and_carc(self):
        """Allowed/paid amounts and a typed CARC land on the remittance."""
        claim = parse_835_to_master_schemas(_load("uhc_paid_multiline.835"))[0].claim
        remit = claim.service_lines[0].remittance
        assert isinstance(remit, ServiceLineRemittance)
        assert remit.allowed_amount == 88.92
        assert remit.paid_amount == 88.92
        assert len(remit.carcs) == 1
        assert isinstance(remit.carcs[0], CARC)
        assert remit.carcs[0].code == "CO45"
        assert remit.carcs[0].amount == 67.5

    def test_multi_triplet_cas_preserved(self):
        """The packed CAS keeps all three CARCs through the pydantic mapping."""
        schemas = parse_835_to_master_schemas(_load("uhc_paid_multiline.835"))
        # claim 2, third service line: CAS*PR*2*5.13**1*110 + CAS*CO*45*184.32
        carcs = schemas[1].claim.service_lines[2].remittance.carcs
        codes = {c.code: c.amount for c in carcs}
        assert codes == {"PR2": 5.13, "PR1": 110.0, "CO45": 184.32}

    def test_rarc_mapped(self):
        """An LQ remark maps onto a typed RARC."""
        schema = parse_835_to_master_schemas(_load("denied_with_rarc.835"))[0]
        rarcs = schema.claim.service_lines[0].remittance.rarcs
        assert len(rarcs) == 1
        assert isinstance(rarcs[0], RARC)
        assert rarcs[0].code == "N130"


class TestSubmissionEcho:
    """SVC-echoed line identifiers land on ServiceLine.submission."""

    def test_procedure_reference_and_service_date(self):
        """Procedure code, reference id, and a typed service date are populated."""
        claim = parse_835_to_master_schemas(_load("uhc_paid_multiline.835"))[0].claim
        submission = claim.service_lines[0].submission
        assert submission.procedure_code == "B4152"
        assert submission.reference_id == "800941258001"
        assert submission.service_date == date(2020, 12, 21)


class TestClaimLevelAdjustments:
    """Claim-level CAS reaches misc.adjustments in the platform's DB key shape."""

    def test_misc_adjustments_use_db_column_keys(self):
        """A claim-level CAS maps to the snake_case group_code/reason_code keys."""
        schema = parse_835_to_master_schemas(_load("denied_with_rarc.835"))[0]
        assert schema.status is None
        assert schema.claim.claim_id_number == "ACCT-90001"
        adjustments = schema.misc.adjustments
        assert len(adjustments) == 1
        assert adjustments[0]["group_code"] == "CO"
        assert adjustments[0]["reason_code"] == "29"
        assert adjustments[0]["reason_code_amt"] == 500.0


class TestPayer:
    """N1*PR maps onto claim.loop2000b.payer."""

    def test_payer_name_and_id(self):
        """Payer name and id land on loop2000b.payer."""
        schema = parse_835_to_master_schemas(_load("uhc_paid_multiline.835"))[0]
        payer = schema.claim.loop2000b.payer
        assert payer.name == "UNITED HEALTHCARE INSURANCE COMPANY"
        assert payer.id == "87726"


class TestEntityConverters:
    """Per-entity converters usable independently of the full MasterSchema."""

    def test_to_carc_ignores_extra_parser_keys(self):
        """to_carc keeps code/amount/description and drops groupCode/quantity."""
        carc = to_carc(
            {
                "code": "CO45",
                "groupCode": "CO",
                "reasonCode": "45",
                "amount": 67.5,
                "quantity": None,
                "description": None,
            }
        )
        assert isinstance(carc, CARC)
        assert carc.code == "CO45"
        assert carc.amount == 67.5
        assert not hasattr(carc, "groupCode")

    def test_to_rarc(self):
        """to_rarc builds a RARC from a remark dict."""
        rarc = to_rarc({"code": "N130", "description": None})
        assert isinstance(rarc, RARC)
        assert rarc.code == "N130"

    def test_to_service_line_remittance(self):
        """to_service_line_remittance builds from a line's remittance dict."""
        line = _uhc_claim1()["serviceLines"][0]
        remit = to_service_line_remittance(line["remittance"])
        assert isinstance(remit, ServiceLineRemittance)
        assert remit.paid_amount == 88.92

    def test_to_service_line(self):
        """to_service_line builds submission + remittance from a line dict."""
        line = _uhc_claim1()["serviceLines"][0]
        sl = to_service_line(line)
        assert isinstance(sl, ServiceLine)
        assert sl.submission.procedure_code == "B4152"
        assert sl.remittance.carcs[0].code == "CO45"

    def test_parse_835_to_claims(self):
        """parse_835_to_claims returns Claim instances across all sets."""
        claims = parse_835_to_claims(_load("uhc_paid_multiline.835"))
        assert len(claims) == 2
        assert all(isinstance(c, Claim) for c in claims)


class TestRealPayerVariance:
    """A second real payer (eMedNY / Medicaid) must map without coercion errors."""

    def test_emedny_maps_to_master_schemas(self):
        """The eMedNY sample converts to MasterSchema instances without raising."""
        schemas = parse_835_to_master_schemas(_load("emedny_medicaid.835"))
        assert len(schemas) >= 3
        assert all(isinstance(s, MasterSchema) for s in schemas)
        assert all(s.claim.claim_id_number for s in schemas)


class TestDescriptionEnrichment:
    """CARC/RARC descriptions are filled from the X12 reference in the output."""

    def test_line_carc_description_enriched(self):
        """A line CARC (CO45) gets its X12 description via the reference."""
        schema = parse_835_to_master_schemas(_load("x221_ex04_carc45.835"))[0]
        carc = schema.claim.service_lines[0].remittance.carcs[0]
        assert carc.code == "CO45"
        assert carc.description is not None
        assert carc.description.startswith("Charge exceeds fee schedule")

    def test_rarc_description_enriched(self):
        """A RARC (N130) gets its X12 description in the pydantic output."""
        schema = parse_835_to_master_schemas(_load("denied_with_rarc.835"))[0]
        rarc = schema.claim.service_lines[0].remittance.rarcs[0]
        assert rarc.code == "N130"
        assert rarc.description is not None

    def test_not_covered_and_bundled_carc_descriptions(self):
        """CO-204 (not covered) and CO-97 (bundled) resolve to descriptions."""
        schema = parse_835_to_master_schemas(_load("x221_ex04_carc45.835"))[0]
        by_code = {
            c.code: c.description
            for sl in schema.claim.service_lines
            for c in sl.remittance.carcs
        }
        assert by_code["CO204"] is not None
        assert by_code["CO97"] is not None


class TestX12ExampleModels:
    """Official X12 005010X221 examples map through the pydantic output too."""

    def test_ex06_claim_level_cas_to_misc_adjustments(self):
        """Example 06's packed claim-level CAS -> two snake_case misc.adjustments."""
        schema = parse_835_to_master_schemas(
            _load("x221_ex06_inpatient_not_covered.835")
        )[0]
        adjustments = schema.misc.adjustments
        assert len(adjustments) == 2
        assert {a["group_code"] for a in adjustments} == {"CO"}
        assert {a["reason_code"] for a in adjustments} == {"197", "45"}
        assert schema.claim.loop2000b.payer.name == "ANY PLAN USA"

    def test_ex01_all_examples_map_to_master_schemas(self):
        """Every X12 example converts to MasterSchema instances without error."""
        for name in (
            "x221_ex01_dollars_data_separate.835",
            "x221_ex02_multi_claim_single_check.835",
            "x221_ex04_carc45.835",
        ):
            schemas = parse_835_to_master_schemas(_load(name))
            assert schemas
            assert all(isinstance(s, MasterSchema) for s in schemas)


class TestAliasSerialization:
    """Round-tripping to JSON uses the master_schema camelCase aliases."""

    def test_dump_by_alias_uses_camel_case(self):
        """model_dump(by_alias=True) emits the schema's camelCase field names."""
        claim = _uhc_claim1()
        dumped = to_master_schema(claim, production_date="20210201").model_dump(
            by_alias=True, exclude_none=True
        )
        claim_keys = dumped["claim"].keys()
        assert "claimIdNumber" in claim_keys
        assert "totalClaimChargeAmount" in claim_keys
        assert dumped["claim"]["serviceLines"][0]["remittance"]["carcs"][0]["code"] == (
            "CO45"
        )
