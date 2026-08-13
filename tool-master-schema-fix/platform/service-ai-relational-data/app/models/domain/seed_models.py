"""Explicit SQLAlchemy models for seeded data entities."""

from typing import Any

from sqlalchemy import ARRAY, Boolean, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import BaseModel


class AuthenticationConfiguration(Base):
    """SQLAlchemy model for AuthenticationConfiguration."""

    __tablename__ = "authentication_configuration"

    id: Mapped[str] = mapped_column(String(50), primary_key=True)
    name: Mapped[str | None] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)
    active: Mapped[bool | None] = mapped_column(Boolean, default=False)
    type: Mapped[str | None] = mapped_column(String(50))
    protocol: Mapped[str | None] = mapped_column(String(50))
    signup_enabled: Mapped[bool | None] = mapped_column(Boolean, default=False)
    auto_login: Mapped[bool | None] = mapped_column(Boolean, default=False)
    activate_new_account: Mapped[bool | None] = mapped_column(Boolean, default=False)
    sortId: Mapped[int | None] = mapped_column(Integer)
    profiles: Mapped[list[Any] | None] = mapped_column(JSONB)
    default_role_id: Mapped[str | None] = mapped_column(String(50))


class ConnectionConfiguration(Base):
    """SQLAlchemy model for ConnectionConfiguration."""

    __tablename__ = "connection_configuration"

    id: Mapped[str] = mapped_column(String(50), primary_key=True)
    name: Mapped[str | None] = mapped_column(String(255))
    type: Mapped[str | None] = mapped_column(String(50))
    frequency: Mapped[str | None] = mapped_column(String(50))
    time: Mapped[str | None] = mapped_column(String(50))
    config: Mapped[dict | None] = mapped_column(JSONB)


class EhrVendor(Base):
    """SQLAlchemy model for EhrVendor."""

    __tablename__ = "ehr_vendor"

    id: Mapped[str] = mapped_column(String(50), primary_key=True)
    name: Mapped[str | None] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)


class MedicalCode(Base):
    """SQLAlchemy model for MedicalCode."""

    __tablename__ = "medical_code"

    id: Mapped[str] = mapped_column(String(50), primary_key=True)
    codes: Mapped[list[Any] | None] = mapped_column(JSONB)


class OnboardingStep(Base):
    """SQLAlchemy model for OnboardingStep."""

    __tablename__ = "onboarding_step"

    id: Mapped[str] = mapped_column(String(50), primary_key=True)
    completed: Mapped[bool | None] = mapped_column(Boolean, default=False)
    steps: Mapped[list[Any] | None] = mapped_column(JSONB)


class Role(Base):
    """SQLAlchemy model for Role."""

    __tablename__ = "role"

    id: Mapped[str] = mapped_column(String(50), primary_key=True)
    name: Mapped[str | None] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)


class SecuritySetting(Base):
    """SQLAlchemy model for SecuritySetting."""

    __tablename__ = "security_setting"

    id: Mapped[str] = mapped_column(String(50), primary_key=True)
    domainSettings: Mapped[dict | None] = mapped_column(JSONB)
    ipSettings: Mapped[dict | None] = mapped_column(JSONB)


class Tool(Base):
    """SQLAlchemy model for Tool."""

    __tablename__ = "tool"

    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    name: Mapped[str | None] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)
    type: Mapped[str | None] = mapped_column(String(50))
    connection_id: Mapped[str | None] = mapped_column(String(50))
    params: Mapped[dict | None] = mapped_column(JSONB)
    metadata_: Mapped[dict | None] = mapped_column("metadata", JSONB)


class TruepayPayer(BaseModel):
    """SQLAlchemy model for TruepayPayer."""

    __tablename__ = "truepay_payer"

    external_payer_id: Mapped[str | None] = mapped_column(String(255))
    payer_id_aliases: Mapped[list[str] | None] = mapped_column(ARRAY(String))
    payer_name: Mapped[str | None] = mapped_column(String(255))
    payer_name_aliases: Mapped[list[str] | None] = mapped_column(ARRAY(String))
    operating_states: Mapped[list[str] | None] = mapped_column(ARRAY(String))
    website_url: Mapped[str | None] = mapped_column(String(255))
    coverage_types: Mapped[list[str] | None] = mapped_column(ARRAY(String))
