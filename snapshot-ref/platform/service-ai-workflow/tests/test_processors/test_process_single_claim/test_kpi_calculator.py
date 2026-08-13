"""Tests for the KPICalculatorNode component."""

import pytest

from app.components.processors.process_single_claim.kpi_calculator import (
    KPICalculatorNode,
)


def _make_frontend_output(services: list[dict]) -> dict:
    """Build a minimal frontend_output dict with the given services."""
    return {"id": "CLAIM-1", "services": services}


def _payment(
    billed: float = 0,
    allowed: float = 0,
    denied: float = 0,
    paid: float = 0,
) -> dict:
    """Shorthand for a payment sub-dict."""
    return {
        "billed_amount": billed,
        "allowed_amount": allowed,
        "denied_amount": denied,
        "paid_amount": paid,
    }


# ------------------------------------------------------------------
# sync stub
# ------------------------------------------------------------------
def test_run_raises_not_implemented():
    """Raise NotImplementedError for sync run."""
    node = KPICalculatorNode()
    with pytest.raises(NotImplementedError):
        node.run(frontend_output=_make_frontend_output([]))


# ------------------------------------------------------------------
# accounts_receivable
# ------------------------------------------------------------------
@pytest.mark.asyncio
async def test_accounts_receivable_basic():
    """AR = billed − allowed, rounded to 2dp."""
    services = [
        {"payment": _payment(billed=500, allowed=350)},
        {"payment": _payment(billed=200, allowed=150)},
    ]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    # (500+200) − (350+150) = 200
    assert result["enriched_claim"]["accounts_receivable"] == 200.00


@pytest.mark.asyncio
async def test_accounts_receivable_negative_floors_to_zero():
    """AR is 0 when allowed exceeds billed."""
    services = [{"payment": _payment(billed=100, allowed=250)}]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    assert result["enriched_claim"]["accounts_receivable"] == 0


@pytest.mark.asyncio
async def test_accounts_receivable_rounds_to_two_decimals():
    """AR rounds to two decimal places."""
    services = [{"payment": _payment(billed=100.555, allowed=0.001)}]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    assert result["enriched_claim"]["accounts_receivable"] == 100.55


# ------------------------------------------------------------------
# revenue_recollection_rate
# ------------------------------------------------------------------
@pytest.mark.asyncio
async def test_revenue_recollection_rate_basic():
    """Rate = ((billed − denied) / billed) × 100."""
    services = [
        {"payment": _payment(billed=1000, denied=200)},
        {"payment": _payment(billed=500, denied=100)},
    ]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    # ((1500 − 300) / 1500) × 100 = 80.0
    assert result["enriched_claim"]["revenue_recollection_rate"] == 80.0


@pytest.mark.asyncio
async def test_revenue_recollection_rate_zero_billed_returns_zero():
    """Rate is 0 when total billed is 0."""
    services = [{"payment": _payment(billed=0, denied=0)}]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    assert result["enriched_claim"]["revenue_recollection_rate"] == 0.0


@pytest.mark.asyncio
async def test_revenue_recollection_rate_clamped_to_100():
    """Rate is clamped at 100 (denied cannot be negative in practice, but guard)."""
    services = [{"payment": _payment(billed=100, denied=-50)}]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    assert result["enriched_claim"]["revenue_recollection_rate"] == 100.0


@pytest.mark.asyncio
async def test_revenue_recollection_rate_fully_denied():
    """Rate is 0 when entire billed amount is denied."""
    services = [{"payment": _payment(billed=500, denied=500)}]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    assert result["enriched_claim"]["revenue_recollection_rate"] == 0.0


@pytest.mark.asyncio
async def test_revenue_recollection_rate_rounds_to_four_decimals():
    """Rate rounds to four decimal places."""
    # ((300 − 100) / 300) × 100 = 66.66666...
    services = [{"payment": _payment(billed=300, denied=100)}]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    assert result["enriched_claim"]["revenue_recollection_rate"] == 66.6667


# ------------------------------------------------------------------
# edge cases
# ------------------------------------------------------------------
# ------------------------------------------------------------------
# write_off_ratio
# ------------------------------------------------------------------
@pytest.mark.asyncio
async def test_write_off_ratio_uses_allowed_when_present():
    """Write-off = billed − allowed when allowed > 0."""
    services = [
        {"payment": _payment(billed=1000, allowed=700, paid=650)},
    ]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    # (1000 − 700) / 1000 × 100 = 30.0
    assert result["enriched_claim"]["write_off_ratio"] == 30.0


@pytest.mark.asyncio
async def test_write_off_ratio_falls_back_to_paid_when_no_allowed():
    """Write-off = billed − paid when allowed is 0."""
    services = [
        {"payment": _payment(billed=500, allowed=0, paid=200)},
    ]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    # (500 − 200) / 500 × 100 = 60.0
    assert result["enriched_claim"]["write_off_ratio"] == 60.0


@pytest.mark.asyncio
async def test_write_off_ratio_includes_contractual_adjustments():
    """Explicit write-off adjustments are added to the write-off total."""
    services = [
        {
            "payment": _payment(billed=1000, allowed=800, paid=750),
            "adjustments": [
                {"amount": 50.0, "nature": "contractual", "type": ""},
            ],
        },
    ]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    # base = 1000 − 800 = 200, + 50 adjustment = 250
    # 250 / 1000 × 100 = 25.0
    assert result["enriched_claim"]["write_off_ratio"] == 25.0


@pytest.mark.asyncio
async def test_write_off_ratio_matches_by_type():
    """Adjustment matched by type (not nature) is included."""
    services = [
        {
            "payment": _payment(billed=400, allowed=300),
            "adjustments": [
                {"amount": 20.0, "nature": "other", "type": "write-off"},
            ],
        },
    ]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    # (400 − 300 + 20) / 400 × 100 = 30.0
    assert result["enriched_claim"]["write_off_ratio"] == 30.0


@pytest.mark.asyncio
async def test_write_off_ratio_ignores_non_writeoff_adjustments():
    """Adjustments with unrelated nature/type are not counted."""
    services = [
        {
            "payment": _payment(billed=400, allowed=300),
            "adjustments": [
                {"amount": 20.0, "nature": "denial", "type": "coding-error"},
            ],
        },
    ]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    # (400 − 300) / 400 × 100 = 25.0 — adjustment NOT included
    assert result["enriched_claim"]["write_off_ratio"] == 25.0


@pytest.mark.asyncio
async def test_write_off_ratio_zero_billed():
    """Write-off ratio is 0 when billed is 0."""
    services = [{"payment": _payment(billed=0)}]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    assert result["enriched_claim"]["write_off_ratio"] == 0.0


@pytest.mark.asyncio
async def test_write_off_ratio_rounds_to_four_decimals():
    """Write-off ratio rounds to four decimal places."""
    services = [{"payment": _payment(billed=300, allowed=200)}]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    # (300 − 200) / 300 × 100 = 33.33333...
    assert result["enriched_claim"]["write_off_ratio"] == 33.3333


# ------------------------------------------------------------------
# edge cases
# ------------------------------------------------------------------
@pytest.mark.asyncio
async def test_no_services():
    """All KPIs default to 0 when there are no services."""
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output([]),
    )
    claim = result["enriched_claim"]
    assert claim["accounts_receivable"] == 0
    assert claim["revenue_recollection_rate"] == 0.0
    assert claim["write_off_ratio"] == 0.0


@pytest.mark.asyncio
async def test_missing_payment_key():
    """Services without a payment key are treated as zero amounts."""
    services = [{}]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    claim = result["enriched_claim"]
    assert claim["accounts_receivable"] == 0
    assert claim["revenue_recollection_rate"] == 0.0
    assert claim["write_off_ratio"] == 0.0


@pytest.mark.asyncio
async def test_none_amounts_treated_as_zero():
    """None values in payment fields are treated as zero."""
    services = [
        {
            "payment": {
                "billed_amount": None,
                "allowed_amount": None,
                "denied_amount": None,
                "paid_amount": None,
            }
        }
    ]
    result = await KPICalculatorNode().run_async(
        frontend_output=_make_frontend_output(services),
    )
    claim = result["enriched_claim"]
    assert claim["accounts_receivable"] == 0
    assert claim["revenue_recollection_rate"] == 0.0
    assert claim["write_off_ratio"] == 0.0


@pytest.mark.asyncio
async def test_does_not_mutate_unrelated_fields():
    """Existing fields on frontend_output are preserved."""
    fe = _make_frontend_output([{"payment": _payment(billed=100, allowed=80)}])
    fe["status"] = "complete"
    fe["summary"] = "original"

    result = await KPICalculatorNode().run_async(frontend_output=fe)
    claim = result["enriched_claim"]

    assert claim["status"] == "complete"
    assert claim["summary"] == "original"
    assert claim["id"] == "CLAIM-1"
