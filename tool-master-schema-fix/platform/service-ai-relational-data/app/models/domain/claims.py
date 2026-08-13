"""Explicit SQLAlchemy models for the Zone 1 Claims Domain."""

import uuid
from datetime import date, datetime
from typing import TYPE_CHECKING, Optional

if TYPE_CHECKING:
    from app.models.domain.platform import Organization

from sqlalchemy import (
    ARRAY,
    CHAR,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Numeric,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB, VARCHAR
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import BaseModel


class Encounter(BaseModel):
    """SQLAlchemy model for Encounter."""

    __tablename__ = "encounter"

    checkin: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    checkout: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    claims: Mapped[list["Claim"]] = relationship(back_populates="encounter")


class Patient(BaseModel):
    """SQLAlchemy model for Patient."""

    __tablename__ = "patient"

    firstname: Mapped[str | None] = mapped_column(String(255))
    middlename: Mapped[str | None] = mapped_column(String(255))
    lastname: Mapped[str | None] = mapped_column(String(255))
    birthdate: Mapped[date | None] = mapped_column(Date)
    address: Mapped[str | None] = mapped_column(String(255))
    city: Mapped[str | None] = mapped_column(String(255))
    country: Mapped[str | None] = mapped_column(String(255))
    sex: Mapped[str | None] = mapped_column(CHAR(1))

    claims: Mapped[list["Claim"]] = relationship(back_populates="patient")


class Provider(BaseModel):
    """SQLAlchemy model for Provider."""

    __tablename__ = "provider"

    npi: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    firstname: Mapped[str | None] = mapped_column(String(255))
    middlename: Mapped[str | None] = mapped_column(String(255))
    lastname: Mapped[str | None] = mapped_column(String(255))

    claims: Mapped[list["Claim"]] = relationship(back_populates="provider")


class Payer(BaseModel):
    """SQLAlchemy model for Payer."""

    __tablename__ = "payer"

    name: Mapped[str | None] = mapped_column(String(255))

    claims: Mapped[list["Claim"]] = relationship(back_populates="payer")


class Claim(BaseModel):
    """SQLAlchemy model for Claim."""

    __tablename__ = "claim"

    encounter_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("encounter.id"))
    patient_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("patient.id"))
    provider_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("provider.id"))
    payer_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("payer.id"))

    organization_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("organization.id")
    )
    execution_id: Mapped[uuid.UUID | None] = mapped_column()

    status: Mapped[str | None] = mapped_column(String(50))
    summary: Mapped[str | None] = mapped_column(Text)

    billed_amount: Mapped[float | None] = mapped_column(Numeric(10, 2))
    allowed_amount: Mapped[float | None] = mapped_column(Numeric(10, 2))
    paid_amount: Mapped[float | None] = mapped_column(Numeric(10, 2))
    denied_amount: Mapped[float | None] = mapped_column(Numeric(10, 2))
    potential_amount: Mapped[float | None] = mapped_column(Numeric(10, 2))
    
    source_claim_guid: Mapped[str | None] = mapped_column(String(255))
    write_off_ratio: Mapped[float | None] = mapped_column(Numeric(10, 4))
    accounts_receivable: Mapped[float | None] = mapped_column(Numeric(10, 2))
    revenue_recollection_rate: Mapped[float | None] = mapped_column(Numeric(10, 4))
    potential_revenue_rate: Mapped[float | None] = mapped_column(Numeric(10, 4))
    contract_id: Mapped[str | None] = mapped_column(String(255))
    contract_name: Mapped[str | None] = mapped_column(String(255))
    appeal_deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    appeal_status: Mapped[str | None] = mapped_column(String(50))
    denied_services_count: Mapped[int | None] = mapped_column(SmallInteger)
    services_count: Mapped[int | None] = mapped_column(SmallInteger)
    tags: Mapped[list[str] | None] = mapped_column(ARRAY(String))
    denial_code_items: Mapped[list[dict] | None] = mapped_column(JSONB)

    created_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    source_created_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    source_modified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    encounter: Mapped[Optional["Encounter"]] = relationship(back_populates="claims")
    patient: Mapped[Optional["Patient"]] = relationship(back_populates="claims")
    provider: Mapped[Optional["Provider"]] = relationship(back_populates="claims")
    payer: Mapped[Optional["Payer"]] = relationship(back_populates="claims")
    organization: Mapped[Optional["Organization"]] = relationship()

    services: Mapped[list["ClaimService"]] = relationship(
        back_populates="claim", cascade="all, delete-orphan"
    )
    recommendations: Mapped[list["ClaimRecommendation"]] = relationship(
        back_populates="claim", cascade="all, delete-orphan"
    )
    modifiers: Mapped[list["ClaimModifier"]] = relationship(
        back_populates="claim", cascade="all, delete-orphan"
    )
    provisions: Mapped[list["ClaimProvision"]] = relationship(
        back_populates="claim", cascade="all, delete-orphan"
    )


class ClaimService(BaseModel):
    """SQLAlchemy model for ClaimService."""

    __tablename__ = "claim_service"

    claim_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("claim.id"))

    procedure_code: Mapped[str | None] = mapped_column(String(50))
    procedure_type: Mapped[str | None] = mapped_column(String(50))
    procedure_description: Mapped[str | None] = mapped_column(Text)

    service_from: Mapped[date | None] = mapped_column(Date)
    service_to: Mapped[date | None] = mapped_column(Date)

    billed_amount: Mapped[float | None] = mapped_column(Numeric(10, 2))
    allowed_amount: Mapped[float | None] = mapped_column(Numeric(10, 2))
    paid_amount: Mapped[float | None] = mapped_column(Numeric(10, 2))
    denied_amount: Mapped[float | None] = mapped_column(Numeric(10, 2))
    potential_amount: Mapped[float | None] = mapped_column(Numeric(10, 2))

    claim: Mapped[Optional["Claim"]] = relationship(back_populates="services")

    adjustments: Mapped[list["ServiceAdjustment"]] = relationship(
        back_populates="claim_service", cascade="all, delete-orphan"
    )
    diagnoses: Mapped[list["ServiceDiagnosis"]] = relationship(
        back_populates="claim_service", cascade="all, delete-orphan"
    )
    coverages: Mapped[list["ServiceCoverage"]] = relationship(
        back_populates="claim_service", cascade="all, delete-orphan"
    )
    recommendations: Mapped[list["ServiceRecommendation"]] = relationship(
        back_populates="claim_service", cascade="all, delete-orphan"
    )
    modifiers: Mapped[list["ClaimServiceModifier"]] = relationship(
        back_populates="claim_service", cascade="all, delete-orphan"
    )
    provisions: Mapped[list["ClaimServiceProvision"]] = relationship(
        back_populates="claim_service", cascade="all, delete-orphan"
    )


class ContractModifier(BaseModel):
    """SQLAlchemy model for TruePay contract modifier references."""

    __tablename__ = "contract_modifier"
    __table_args__ = (
        UniqueConstraint(
            "contract_id",
            "external_id",
            name="uq_contract_modifier_contract_external",
        ),
    )

    external_id: Mapped[str | None] = mapped_column(String(255), index=True)
    contract_id: Mapped[str | None] = mapped_column(String(255), index=True)
    name: Mapped[str | None] = mapped_column(String(255))

    claims: Mapped[list["ClaimModifier"]] = relationship(
        back_populates="modifier", cascade="all, delete-orphan"
    )
    claim_services: Mapped[list["ClaimServiceModifier"]] = relationship(
        back_populates="modifier", cascade="all, delete-orphan"
    )


class ContractProvision(BaseModel):
    """SQLAlchemy model for TruePay contract provision references."""

    __tablename__ = "contract_provision"
    __table_args__ = (
        UniqueConstraint(
            "contract_id",
            "external_id",
            name="uq_contract_provision_contract_external",
        ),
    )

    external_id: Mapped[str | None] = mapped_column(String(255), index=True)
    contract_id: Mapped[str | None] = mapped_column(String(255), index=True)
    name: Mapped[str | None] = mapped_column(String(255))

    claims: Mapped[list["ClaimProvision"]] = relationship(
        back_populates="provision", cascade="all, delete-orphan"
    )
    claim_services: Mapped[list["ClaimServiceProvision"]] = relationship(
        back_populates="provision", cascade="all, delete-orphan"
    )


class ClaimModifier(BaseModel):
    """SQLAlchemy model for claim to contract modifier associations."""

    __tablename__ = "claim_modifier"
    __table_args__ = (
        UniqueConstraint("claim_id", "modifier_id", name="uq_claim_modifier_pair"),
    )

    claim_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("claim.id", ondelete="CASCADE"), index=True
    )
    modifier_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("contract_modifier.id", ondelete="CASCADE"), index=True
    )

    claim: Mapped["Claim"] = relationship(back_populates="modifiers")
    modifier: Mapped["ContractModifier"] = relationship(back_populates="claims")


class ClaimProvision(BaseModel):
    """SQLAlchemy model for claim to contract provision associations."""

    __tablename__ = "claim_provision"
    __table_args__ = (
        UniqueConstraint("claim_id", "provision_id", name="uq_claim_provision_pair"),
    )

    claim_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("claim.id", ondelete="CASCADE"), index=True
    )
    provision_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("contract_provision.id", ondelete="CASCADE"), index=True
    )

    claim: Mapped["Claim"] = relationship(back_populates="provisions")
    provision: Mapped["ContractProvision"] = relationship(back_populates="claims")


class ClaimServiceModifier(BaseModel):
    """SQLAlchemy model for claim service to contract modifier associations."""

    __tablename__ = "claim_service_modifier"
    __table_args__ = (
        UniqueConstraint(
            "claim_service_id",
            "modifier_id",
            name="uq_claim_service_modifier_pair",
        ),
    )

    claim_service_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("claim_service.id", ondelete="CASCADE"), index=True
    )
    modifier_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("contract_modifier.id", ondelete="CASCADE"), index=True
    )

    claim_service: Mapped["ClaimService"] = relationship(back_populates="modifiers")
    modifier: Mapped["ContractModifier"] = relationship(
        back_populates="claim_services"
    )


class ClaimServiceProvision(BaseModel):
    """SQLAlchemy model for claim service to contract provision associations."""

    __tablename__ = "claim_service_provision"
    __table_args__ = (
        UniqueConstraint(
            "claim_service_id",
            "provision_id",
            name="uq_claim_service_provision_pair",
        ),
    )

    claim_service_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("claim_service.id", ondelete="CASCADE"), index=True
    )
    provision_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("contract_provision.id", ondelete="CASCADE"), index=True
    )

    claim_service: Mapped["ClaimService"] = relationship(back_populates="provisions")
    provision: Mapped["ContractProvision"] = relationship(
        back_populates="claim_services"
    )


class Carc(BaseModel):
    """SQLAlchemy model for Carc."""

    __tablename__ = "carc"

    code: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    description: Mapped[str | None] = mapped_column(Text)


class Rarc(BaseModel):
    """SQLAlchemy model for Rarc."""

    __tablename__ = "rarc"

    code: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    description: Mapped[str | None] = mapped_column(Text)


class ServiceAdjustment(BaseModel):
    """SQLAlchemy model for ServiceAdjustment."""

    __tablename__ = "service_adjustment"

    claim_service_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("claim_service.id")
    )

    nature: Mapped[str | None] = mapped_column(String(50))
    type: Mapped[str | None] = mapped_column(String(50))
    amount: Mapped[float | None] = mapped_column(Numeric(10, 2))
    created_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    carc_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("carc.id"))
    rarc_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("rarc.id"))

    description: Mapped[str | None] = mapped_column(Text)

    claim_service: Mapped[Optional["ClaimService"]] = relationship(
        back_populates="adjustments"
    )
    carc: Mapped[Optional["Carc"]] = relationship()
    rarc: Mapped[Optional["Rarc"]] = relationship()


class ServiceDiagnosis(BaseModel):
    """SQLAlchemy model for ServiceDiagnosis."""

    __tablename__ = "service_diagnosis"

    claim_service_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("claim_service.id")
    )

    diagnosis_code: Mapped[str | None] = mapped_column(String(50))
    pointer_position: Mapped[int | None] = mapped_column(SmallInteger)

    claim_service: Mapped[Optional["ClaimService"]] = relationship(
        back_populates="diagnoses"
    )


class ServiceCoverage(BaseModel):
    """SQLAlchemy model for ServiceCoverage."""

    __tablename__ = "service_coverage"

    claim_service_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("claim_service.id")
    )

    coverage_outcome: Mapped[str | None] = mapped_column(String(50))
    coverage_reason: Mapped[str | None] = mapped_column(Text)
    policy_plan_id: Mapped[str | None] = mapped_column(String(255))
    confidence: Mapped[float | None] = mapped_column(Numeric(5, 2))
    cpt_supported: Mapped[bool | None] = mapped_column(Boolean)
    dx_supported_any: Mapped[bool | None] = mapped_column(Boolean)

    matched_dx_codes: Mapped[list[str] | None] = mapped_column(ARRAY(VARCHAR))
    policy_icd10_count: Mapped[int | None] = mapped_column(SmallInteger)
    dx_suggestions: Mapped[list[str] | None] = mapped_column(ARRAY(VARCHAR))

    claim_service: Mapped[Optional["ClaimService"]] = relationship(
        back_populates="coverages"
    )


class ClaimRecommendation(BaseModel):
    """SQLAlchemy model for ClaimRecommendation."""

    __tablename__ = "claim_recommendation"

    claim_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("claim.id"))

    version: Mapped[int | None] = mapped_column(SmallInteger)
    created_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    confidence_score: Mapped[float | None] = mapped_column(Numeric(5, 2))
    x12_837: Mapped[str | None] = mapped_column(Text)
    summary: Mapped[str | None] = mapped_column(Text)

    claim: Mapped[Optional["Claim"]] = relationship(back_populates="recommendations")


class ServiceRecommendation(BaseModel):
    """SQLAlchemy model for ServiceRecommendation."""

    __tablename__ = "service_recommendation"

    claim_service_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("claim_service.id")
    )

    version: Mapped[int | None] = mapped_column(SmallInteger)
    created_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    confidence_score: Mapped[float | None] = mapped_column(Numeric(5, 2))
    summary: Mapped[str | None] = mapped_column(Text)

    claim_service: Mapped[Optional["ClaimService"]] = relationship(
        back_populates="recommendations"
    )
