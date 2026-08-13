"""Tests for the X12 835 (ERA) remittance parser.

Written test-first (AI-14456 / spike AI-14735). Fixtures under
``tests/x835/fixtures`` are grounded on real published payer 835 samples so the
parser is validated against the actual format rather than our assumptions — see
``FIXTURES.md`` there. The load-bearing case is the multi-triplet ``CAS`` segment
(``CAS*PR*2*5.13**1*110``), which naive parsers silently truncate to the first
adjustment.
"""

from pathlib import Path

import pytest

from library_ai_x12.x835.parse import parse_835

FIXTURES = Path(__file__).parent / "fixtures"


def _load(name: str) -> str:
    return (FIXTURES / name).read_text()


@pytest.fixture
def uhc() -> list[dict]:
    """Parse the real UnitedHealthcare 835 (two paid claims, multi-triplet CAS)."""
    return parse_835(_load("uhc_paid_multiline.835"))


@pytest.fixture
def denied() -> list[dict]:
    """Parse the authored denial 835 (CLP02=4, claim- vs line-level CAS, RARC)."""
    return parse_835(_load("denied_with_rarc.835"))


def _line_by_ref(claim: dict, reference_id: str) -> dict:
    return next(sl for sl in claim["serviceLines"] if sl["referenceId"] == reference_id)


class TestSegmentSplitting:
    """Envelope tokenization and separator detection."""

    def test_empty_input_returns_empty(self):
        """Empty or whitespace input yields no transactions."""
        assert parse_835("") == []
        assert parse_835("   \n  ") == []

    def test_garbage_input_does_not_raise(self):
        """Non-EDI input returns an empty list instead of raising."""
        assert parse_835("hello world, this is not EDI") == []

    def test_tolerates_segment_newlines(self, denied):
        """A newline-delimited 835 parses the same as a single-line one."""
        assert len(denied) == 1
        assert denied[0]["claims"][0]["claimId"] == "ACCT-90001"


class TestTransactionHeader:
    """BPR / N1 header fields on each transaction set."""

    def test_single_transaction(self, uhc):
        """One ST/835 yields one transaction dict."""
        assert len(uhc) == 1

    def test_payer_and_payee_names(self, uhc):
        """N1*PR and N1*PE populate payer/payee names and ids (N104)."""
        txn = uhc[0]
        assert txn["payerName"] == "UNITED HEALTHCARE INSURANCE COMPANY"
        assert txn["payerId"] == "87726"
        assert txn["payeeName"] == "KLAUS MEDICAL CENTER"
        assert txn["payeeId"] == "1922164458"

    def test_total_paid_from_bpr(self, uhc):
        """BPR02 populates the transaction total paid."""
        assert uhc[0]["totalPaid"] == 349.99

    def test_production_date(self, uhc):
        """DTM*405 populates the production date."""
        assert uhc[0]["productionDate"] == "20210201"


class TestClaimParsing:
    """CLP claim-level fields."""

    def test_claim_count(self, uhc):
        """Both CLP loops become claims."""
        assert len(uhc[0]["claims"]) == 2

    def test_first_claim_fields(self, uhc):
        """CLP01–CLP07 map to the claim's identity and amounts."""
        clp = uhc[0]["claims"][0]
        assert clp["claimId"] == "001-18573-358"
        assert clp["claimStatusCode"] == "1"
        assert clp["status"] == "paid-or-adjusted"
        assert clp["chargeAmount"] == 341.28
        assert clp["paidAmount"] == 88.92
        assert clp["patientResponsibility"] == 105.26
        assert clp["payerControlNumber"] == "ATL2819897200"

    def test_service_line_count(self, uhc):
        """Each claim collects its own SVC lines."""
        assert len(uhc[0]["claims"][0]["serviceLines"]) == 2
        assert len(uhc[0]["claims"][1]["serviceLines"]) == 3


class TestServiceLineParsing:
    """SVC / AMT / REF line-level fields feeding remittance."""

    def test_procedure_and_amounts(self, uhc):
        """SVC procedure/charge/paid and AMT*B6 allowed amount are captured."""
        line = _line_by_ref(uhc[0]["claims"][0], "800941258001")
        assert line["procedureCode"] == "B4152"
        assert line["chargeAmount"] == 156.42
        assert line["remittance"]["paidAmount"] == 88.92
        assert line["remittance"]["allowedAmount"] == 88.92

    def test_create_timestamp_is_production_date(self, uhc):
        """Line remittance createTimestamp carries the transaction production date."""
        line = _line_by_ref(uhc[0]["claims"][0], "800941258001")
        assert line["remittance"]["createTimestamp"] == "20210201"


class TestCARC:
    """Line-level CAS -> remittance.carcs (code = group+reason)."""

    def test_single_carc(self, uhc):
        """A single-triplet CAS yields one CARC with concatenated code."""
        line = _line_by_ref(uhc[0]["claims"][0], "800941258001")
        carcs = line["remittance"]["carcs"]
        assert len(carcs) == 1
        assert carcs[0]["code"] == "CO45"
        assert carcs[0]["groupCode"] == "CO"
        assert carcs[0]["reasonCode"] == "45"
        assert carcs[0]["amount"] == 67.5

    def test_multiple_cas_segments_on_one_line(self, uhc):
        """Two separate CAS segments on a line yield two CARCs."""
        line = _line_by_ref(uhc[0]["claims"][0], "800941258002")
        codes = {c["code"]: c["amount"] for c in line["remittance"]["carcs"]}
        assert codes == {"PR1": 105.26, "CO45": 79.6}


class TestMultiTripletCAS:
    """Regression guard: a single CAS packs up to 6 adjustments.

    ``CAS*PR*2*5.13**1*110`` carries TWO adjustments (PR/2 $5.13 and PR/1 $110).
    Naive parsers keep only the first; we must keep both.
    """

    def test_all_triplets_extracted(self, uhc):
        """Both triplets of a packed CAS plus a following CAS are all kept."""
        line = _line_by_ref(uhc[0]["claims"][1], "123456789014")
        codes = {c["code"]: c["amount"] for c in line["remittance"]["carcs"]}
        assert codes == {"PR2": 5.13, "PR1": 110.0, "CO45": 184.32}


class TestClaimDenialDetection:
    """Claim-level denial comes from CLP02 (authoritative); lines do not judge."""

    def test_claim_denial_from_clp02(self, denied):
        """CLP02 == '4' marks the claim as a denial."""
        clp = denied[0]["claims"][0]
        assert clp["claimStatusCode"] == "4"
        assert clp["status"] == "denial"

    def test_paid_claim_not_denial(self, uhc):
        """Non-4 CLP02 claims are paid-or-adjusted."""
        assert all(c["status"] == "paid-or-adjusted" for c in uhc[0]["claims"])

    def test_zero_paid_is_a_neutral_fact_not_a_denial(self, uhc):
        """A $0-paid deductible/write-off line reports zeroPaid, not a denial.

        UHC line 800941258002 is fully adjudicated: the patient owes the whole
        allowed amount (PR/1 deductible) with a CO/45 contractual write-off. It
        pays $0 but is NOT a denial — so the parser exposes only the fact and
        makes no line-level denial call (deferred to AI-14455).
        """
        line = _line_by_ref(uhc[0]["claims"][0], "800941258002")
        assert line["remittance"]["paidAmount"] == 0.0
        assert line["remittance"]["zeroPaid"] is True
        assert "status" not in line["remittance"]

    def test_paid_line_reports_not_zero_paid(self, uhc):
        """A paid line reports zeroPaid False."""
        line = _line_by_ref(uhc[0]["claims"][0], "800941258001")
        assert line["remittance"]["zeroPaid"] is False


class TestClaimVsLineCAS:
    """CAS before the first SVC is claim-level; after an SVC it's line-level."""

    def test_claim_level_adjustment(self, denied):
        """A CAS before the first SVC becomes a claim-level adjustment."""
        clp = denied[0]["claims"][0]
        assert len(clp["adjustments"]) == 1
        assert clp["adjustments"][0]["code"] == "CO29"
        assert clp["adjustments"][0]["amount"] == 500.0

    def test_claim_level_cas_not_leaked_into_lines(self, denied):
        """A claim-level CAS does not appear among any line's CARCs."""
        clp = denied[0]["claims"][0]
        all_line_codes = {
            c["code"] for sl in clp["serviceLines"] for c in sl["remittance"]["carcs"]
        }
        assert "CO29" not in all_line_codes

    def test_line_level_carcs(self, denied):
        """CAS segments after an SVC attach to that service line."""
        clp = denied[0]["claims"][0]
        line2 = _line_by_ref(clp, "LINE0002")
        codes = {c["code"]: c["amount"] for c in line2["remittance"]["carcs"]}
        assert codes == {"CO97": 150.0, "PR1": 50.0}


class TestRARC:
    """LQ*HE -> remittance.rarcs."""

    def test_rarc_extracted(self, denied):
        """An LQ remark segment becomes a RARC on the line."""
        clp = denied[0]["claims"][0]
        line1 = _line_by_ref(clp, "LINE0001")
        rarcs = line1["remittance"]["rarcs"]
        assert len(rarcs) == 1
        assert rarcs[0]["code"] == "N130"

    def test_no_rarc_is_empty_list(self, uhc):
        """A line without LQ has an empty rarcs list."""
        line = _line_by_ref(uhc[0]["claims"][0], "800941258001")
        assert line["remittance"]["rarcs"] == []


class TestRealPayerVariance:
    """A second real payer (eMedNY / Medicaid) must parse without error."""

    def test_emedny_parses(self):
        """The eMedNY Medicaid sample parses into resolvable claims."""
        txns = parse_835(_load("emedny_medicaid.835"))
        assert len(txns) == 1
        claims = txns[0]["claims"]
        assert len(claims) >= 3
        for c in claims:
            assert c["claimId"]
            assert c["status"] in {"denial", "paid-or-adjusted"}


X12_EXAMPLES = [
    "x221_ex01_dollars_data_separate.835",
    "x221_ex02_multi_claim_single_check.835",
    "x221_ex03_negotiated_discount.835",
    "x221_ex04_carc45.835",
    "x221_ex06_inpatient_not_covered.835",
]


class TestX12OfficialExamples:
    """The official X12 005010X221 example transactions parse cleanly.

    Verbatim from https://x12.org/examples/005010x221 -- the authoritative source
    for the format, covering separators and structures the payer samples don't.
    """

    @pytest.mark.parametrize("name", X12_EXAMPLES)
    def test_parses_to_valid_claims(self, name):
        """Every X12 example yields claims with ids and a resolved status."""
        txns = parse_835(_load(name))
        assert len(txns) == 1
        claims = [c for c in txns[0]["claims"]]
        assert claims
        for claim in claims:
            assert claim["claimId"]
            assert claim["status"] in {"denial", "paid-or-adjusted"}

    def test_colon_subelement_separator(self):
        """Example 01 uses ':' as the sub-element separator (SVC HC:99211)."""
        claim = parse_835(_load("x221_ex01_dollars_data_separate.835"))[0]["claims"][0]
        line = claim["serviceLines"][0]
        assert line["procedureCode"] == "99211"
        assert line["remittance"]["carcs"] == [
            {
                "code": "PR1",
                "groupCode": "PR",
                "reasonCode": "1",
                "amount": 300.0,
                "quantity": None,
                "description": None,
            }
        ]

    def test_pipe_subelement_separator(self):
        """Example 04 uses '|' as the sub-element separator (SVC HC|99213)."""
        claim = parse_835(_load("x221_ex04_carc45.835"))[0]["claims"][0]
        procs = [sl["procedureCode"] for sl in claim["serviceLines"]]
        assert procs == ["99213", "85003", "36415"]

    def test_zero_paid_line_keeps_its_carc(self):
        """Example 04: the CO-97 bundled line is zero-paid with its CARC intact."""
        claim = parse_835(_load("x221_ex04_carc45.835"))[0]["claims"][0]
        bundled = next(
            sl for sl in claim["serviceLines"] if sl["procedureCode"] == "36415"
        )
        assert bundled["remittance"]["paidAmount"] == 0.0
        assert bundled["remittance"]["zeroPaid"] is True
        assert [c["code"] for c in bundled["remittance"]["carcs"]] == ["CO97"]

    def test_multi_triplet_claim_level_cas(self):
        """Example 06: a packed claim-level CAS yields two adjustments; no lines."""
        claim = parse_835(_load("x221_ex06_inpatient_not_covered.835"))[0]["claims"][0]
        assert claim["serviceLines"] == []
        adjustments = {a["code"]: a["amount"] for a in claim["adjustments"]}
        assert adjustments == {"CO197": 2000.0, "CO45": 30000.0}

    def test_multiple_cas_segments_on_one_line(self):
        """Example 02: 9 claims, and a line carries both a PR and a CO adjustment."""
        claims = parse_835(_load("x221_ex02_multi_claim_single_check.835"))[0]["claims"]
        assert len(claims) == 9
        both = [
            sl
            for claim in claims
            for sl in claim["serviceLines"]
            if {x["code"] for x in sl["remittance"]["carcs"]} >= {"PR3", "CO45"}
        ]
        assert both
