"""Tests for the X12 CARC / group-code reference lookups (AI-14455)."""

import json
from importlib.resources import files
from pathlib import Path

from library_ai_x12.codes import (
    describe_carc,
    describe_group,
    describe_rarc,
    is_carc_deactivated,
    is_rarc_deactivated,
    split_carc,
)
from library_ai_x12.x835.parse import parse_835

FIXTURES = Path(__file__).parent.parent / "x835" / "fixtures"


class TestDescribeCarc:
    """Lookups key on the reason code, not the concatenated CARC."""

    def test_known_reason_codes(self):
        """Well-known reason codes resolve to their X12 descriptions."""
        assert describe_carc("45").startswith("Charge exceeds fee schedule")
        assert describe_carc("1") == "Deductible Amount"
        assert describe_carc("97").startswith("The benefit for this service")

    def test_alphanumeric_reason_code(self):
        """Alphanumeric reason codes (e.g. B15, A1) resolve."""
        assert describe_carc("B15") is not None
        assert describe_carc("A1") is not None

    def test_concatenated_code_does_not_resolve(self):
        """A concatenated 'CO45' is NOT a valid key -- callers pass reason only."""
        assert describe_carc("CO45") is None

    def test_unknown_and_empty(self):
        """Unknown or empty input returns None, never raises."""
        assert describe_carc("ZZZ999") is None
        assert describe_carc("") is None
        assert describe_carc(None) is None


class TestDescribeGroup:
    """Claim-adjustment group codes are a separate table."""

    def test_group_codes(self):
        """CO/PR/OA/PI resolve to their group descriptions."""
        assert describe_group("CO") == "Contractual Obligation"
        assert describe_group("PR") == "Patient Responsibility"
        assert describe_group("oa") == "Other Adjustment"  # case-insensitive
        assert describe_group("PI") == "Payor Initiated Reduction"

    def test_unknown_group(self):
        """Unknown/empty group returns None."""
        assert describe_group("XX") is None
        assert describe_group(None) is None


class TestDescribeRarc:
    """RARC is a straight code -> description lookup."""

    def test_known_codes(self):
        """Well-known RARC codes resolve to descriptions."""
        assert describe_rarc("N130").startswith("Consult plan benefit")
        assert describe_rarc("M15") is not None
        assert describe_rarc("MA130") is not None

    def test_unknown_and_empty(self):
        """Unknown or empty input returns None."""
        assert describe_rarc("ZZ999") is None
        assert describe_rarc("") is None
        assert describe_rarc(None) is None


class TestSplitCarc:
    """Splitting a concatenated CARC into (group, reason)."""

    def test_splits_known_group_prefix(self):
        """A leading group code is separated from the reason code."""
        assert split_carc("CO45") == ("CO", "45")
        assert split_carc("PR1") == ("PR", "1")

    def test_no_group_prefix(self):
        """Without a group prefix the whole string is the reason code."""
        assert split_carc("B15") == (None, "B15")
        assert split_carc("") == (None, "")


class TestDeactivated:
    """Deactivated codes are retained and flagged."""

    def test_deactivated_code_still_resolves(self):
        """A deactivated code (15) still returns a description and is flagged."""
        assert describe_carc("15") is not None
        assert is_carc_deactivated("15") is True

    def test_active_code_not_flagged(self):
        """An active code is not flagged deactivated."""
        assert is_carc_deactivated("45") is False


class TestData:
    """The bundled reference data files are complete and stamped."""

    def _load(self, name: str) -> dict:
        path = files("library_ai_x12.codes") / "data" / f"{name}.json"
        return json.loads(path.read_text(encoding="utf-8"))

    def test_full_carc_codebook_present(self):
        """The full X12 CARC list is bundled (not the 4-code repo seed)."""
        data = self._load("carc")
        assert data["_meta"]["count"] == len(data["codes"])
        assert len(data["codes"]) > 300
        assert any(v["deactivated"] for v in data["codes"].values())

    def test_full_rarc_codebook_present(self):
        """The full X12 RARC list is bundled (not the 3-code repo seed)."""
        data = self._load("rarc")
        assert data["_meta"]["count"] == len(data["codes"])
        assert len(data["codes"]) > 1000
        assert any(v["deactivated"] for v in data["codes"].values())

    def test_meta_provenance(self):
        """Each data file records its source and retrieval date."""
        for name in ("carc", "rarc", "group_codes"):
            meta = self._load(name)["_meta"]
            assert "x12.org" in meta["source"]
            assert meta["retrieved"]


class TestFixtureCompleteness:
    """Every CARC/RARC in the real fixtures must resolve -- ties dict to corpus."""

    def _fixture_codes(self) -> tuple[set[str], set[str]]:
        carc: set[str] = set()
        rarc: set[str] = set()
        for path in FIXTURES.glob("*.835"):
            for txn in parse_835(path.read_text()):
                for claim in txn["claims"]:
                    for adj in claim["adjustments"]:
                        carc.add(adj["reasonCode"])
                    for line in claim["serviceLines"]:
                        for c in line["remittance"]["carcs"]:
                            carc.add(c["reasonCode"])
                        for r in line["remittance"]["rarcs"]:
                            rarc.add(r["code"])
        return carc, rarc

    def test_every_fixture_carc_has_a_description(self):
        """No CARC code appearing in any fixture resolves to None."""
        carc, _ = self._fixture_codes()
        assert carc  # guard: the corpus actually has CARCs
        missing = [c for c in carc if describe_carc(c) is None]
        assert not missing, f"CARC reason codes with no description: {sorted(missing)}"

    def test_every_fixture_rarc_has_a_description(self):
        """No RARC code appearing in any fixture resolves to None."""
        _, rarc = self._fixture_codes()
        assert rarc  # guard: the corpus actually has RARCs
        missing = [c for c in rarc if describe_rarc(c) is None]
        assert not missing, f"RARC codes with no description: {sorted(missing)}"


class TestDeactivatedRarc:
    """RARC deactivation flag works like CARC."""

    def test_rarc_deactivation_flag(self):
        """is_rarc_deactivated returns a bool without raising."""
        assert is_rarc_deactivated("N130") in (True, False)
        assert is_rarc_deactivated("ZZ999") is False
