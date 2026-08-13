# EDI 835 test fixtures

Sample X12 835 (Health Care Claim Payment / Remittance Advice, TR3 005010X221A1)
files used by `tests/x835/test_parse.py`.

Fixtures are grounded on **real, published payer 835 samples** rather than
invented from scratch, so the parser is validated against the actual format —
including quirks like multi-adjustment `CAS` segments — instead of our own
assumptions about it.

| File | Provenance | Exercises |
|------|-----------|-----------|
| `uhc_paid_multiline.835` | Real UnitedHealthcare sample, verbatim | Full envelope, 2 claims, multiple SVC lines, line-level `CAS`, `AMT*B6` allowed amounts, `REF*6R` line control numbers, and a **multi-triplet `CAS`** (`CAS*PR*2*5.13**1*110` → two adjustments in one segment) |
| `emedny_medicaid.835` | Real NY eMedNY (Medicaid) sample, verbatim | Payer-format variance (patient-account CLP ids, `MC` claim filing), multiple claims, `CAS` contractual/timely-filing reasons |
| `denied_with_rarc.835` | **Ailevate-authored** on the 005010X221A1 structure | A denied claim (`CLP02 = 4`), claim-level `CAS` vs line-level `CAS` routing, multiple `CAS` groups on one line (`CO` + `PR`), and an `LQ` remark (RARC `N130`). No public sample carries `CLP02 = 4`, so this case is modeled by hand. Newline-delimited to also prove the parser tolerates segment newlines. |

### Official X12 examples (005010X221)

The `x221_ex*` files are the authoritative example transactions published by X12
at <https://x12.org/examples/005010x221>, extracted verbatim from the segment
listing on each example page. They contain no real PHI.

| File | X12 example | Exercises |
|------|-------------|-----------|
| `x221_ex01_dollars_data_separate.835` | 01 — Dollars and Data Sent Separately | `:` sub-element separator, two claims, `CAS*PR` patient responsibility |
| `x221_ex02_multi_claim_single_check.835` | 02 — Multiple Claims Single Check | 9 claims sharing a claim id, many SVC lines, multiple `CAS` segments on one line (`PR` + `CO`), decimal amounts, zero-paid lines |
| `x221_ex03_negotiated_discount.835` | 03 — Claim Specific Negotiated Discount | `CO*131` negotiated-discount CARC, short `CLP` (no facility/frequency elements) |
| `x221_ex04_carc45.835` | 04 — Claim Adjustment Reason Code 45 | **`\|` sub-element separator**, `MC` claim filing, zero-paid lines with `CO*204` (not covered) and `CO*97` (bundled) |
| `x221_ex06_inpatient_not_covered.835` | 06 — Not Covered/Not Authorized Inpatient Facility claim days | `\|` sub-element separator, a **multi-triplet claim-level `CAS`** (`CAS*CO*197*2000*1*45*30000` before any SVC → two claim-level adjustments) on a claim with **no service lines**, `QTY` |

## Attribution

`uhc_paid_multiline.835` and `emedny_medicaid.835` are taken from the
MIT-licensed `edi-835-parser` project (github.com/keiron-stoddart/edi-835-parser,
`tests/test_edi_835_files/`), which publishes them as payer companion-guide
example remittances. The `x221_ex*` files are X12's own published examples
(<https://x12.org/examples/005010x221>). None contain real PHI.

## Known gap

None of these is a **real athenahealth** 835. The parser must be re-validated
against a genuine athena Outbound-ERA 835 once the SFTP feed lands (payer-specific
segments, how athena populates `REF`/`LQ`). Tracked alongside AI-14456 / the
AI-14735 spike, same pattern as the AI-14648 / AI-14649 verification subtasks.
