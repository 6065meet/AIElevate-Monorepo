"""Tests for describe_transactions -- dict-level CARC/RARC enrichment (AI-14455)."""

from pathlib import Path

from library_ai_x12.x835.parse import describe_transactions, parse_835

FIXTURES = Path(__file__).parent / "fixtures"


def _load(name: str) -> str:
    return (FIXTURES / name).read_text()


class TestDescribeTransactions:
    """The parser leaves descriptions None; describe_transactions fills them."""

    def test_fills_line_carc_and_rarc_in_place(self):
        """Empty line CARC/RARC descriptions are filled, mutating in place."""
        txns = parse_835(_load("denied_with_rarc.835"))
        line = txns[0]["claims"][0]["serviceLines"][0]
        # the parser deliberately leaves descriptions None
        assert line["remittance"]["carcs"][0]["description"] is None

        result = describe_transactions(txns)

        assert result is txns  # same object, filled in place
        assert line["remittance"]["carcs"][0]["description"] is not None
        assert line["remittance"]["rarcs"][0]["description"] is not None

    def test_fills_claim_level_adjustments(self):
        """Claim-level CAS descriptions are filled from the CARC reference."""
        txns = describe_transactions(
            parse_835(_load("x221_ex06_inpatient_not_covered.835"))
        )
        adjustments = txns[0]["claims"][0]["adjustments"]
        assert adjustments
        assert all(a["description"] is not None for a in adjustments)
