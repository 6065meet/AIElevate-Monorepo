"""Tests for Zone 1 claim domain models."""

import uuid

from app.models.domain.claims import (
    Claim,
    ClaimModifier,
    ClaimProvision,
    ClaimService,
    ClaimServiceModifier,
    ClaimServiceProvision,
    ContractModifier,
    ContractProvision,
)


def test_contract_modifier_and_provision_constraints_present():
    """Reference tables constrain TruePay external IDs per contract."""
    modifier_constraints = {
        constraint.name for constraint in ContractModifier.__table__.constraints
    }
    provision_constraints = {
        constraint.name for constraint in ContractProvision.__table__.constraints
    }

    assert "uq_contract_modifier_contract_external" in modifier_constraints
    assert "uq_contract_provision_contract_external" in provision_constraints


def test_claim_contract_association_constraints_present():
    """Join tables prevent duplicate claim/service associations."""
    constraints_by_model = {
        ClaimModifier: "uq_claim_modifier_pair",
        ClaimProvision: "uq_claim_provision_pair",
        ClaimServiceModifier: "uq_claim_service_modifier_pair",
        ClaimServiceProvision: "uq_claim_service_provision_pair",
    }

    for model, constraint_name in constraints_by_model.items():
        constraints = {constraint.name for constraint in model.__table__.constraints}
        assert constraint_name in constraints


def test_claim_contract_association_instantiation():
    """Join models accept UUID foreign keys for future relational joins."""
    claim_id = uuid.uuid4()
    claim_service_id = uuid.uuid4()
    modifier_id = uuid.uuid4()
    provision_id = uuid.uuid4()

    claim = Claim(id=claim_id)
    service = ClaimService(id=claim_service_id, claim_id=claim_id)
    modifier = ContractModifier(
        id=modifier_id,
        external_id="modifier-1",
        contract_id="contract-1",
        name="Modifier 1",
    )
    provision = ContractProvision(
        id=provision_id,
        external_id="provision-1",
        contract_id="contract-1",
        name="Provision 1",
    )

    claim_modifier = ClaimModifier(claim_id=claim.id, modifier_id=modifier.id)
    claim_provision = ClaimProvision(claim_id=claim.id, provision_id=provision.id)
    service_modifier = ClaimServiceModifier(
        claim_service_id=service.id,
        modifier_id=modifier.id,
    )
    service_provision = ClaimServiceProvision(
        claim_service_id=service.id,
        provision_id=provision.id,
    )

    assert claim_modifier.claim_id == claim_id
    assert claim_provision.provision_id == provision_id
    assert service_modifier.claim_service_id == claim_service_id
    assert service_provision.provision_id == provision_id
