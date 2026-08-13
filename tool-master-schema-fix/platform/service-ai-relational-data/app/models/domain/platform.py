"""Explicit SQLAlchemy models for the Zone 2 Platform Domain."""

import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import BaseModel, TimestampMixin


class Organization(BaseModel):
    """SQLAlchemy model for Organization."""

    __tablename__ = "organization"

    name: Mapped[str] = mapped_column(String(255))
    status: Mapped[str | None] = mapped_column(String(50), nullable=True)
    notes: Mapped[bool | None] = mapped_column(Boolean, nullable=True)

    contracts: Mapped[list["Contract"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    users: Mapped[list["AppUser"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    connections: Mapped[list["OrganizationConnection"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )


class Connection(BaseModel, TimestampMixin):
    """SQLAlchemy model for Connection."""

    __tablename__ = "connection"

    name: Mapped[str] = mapped_column(String(255))
    type: Mapped[str] = mapped_column(String(50))
    frequency: Mapped[str | None] = mapped_column(String(50), nullable=True)
    time: Mapped[str | None] = mapped_column(String(50), nullable=True)
    config: Mapped[dict] = mapped_column(JSONB)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    last_processed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    last_workflow_run_id: Mapped[str | None] = mapped_column(String(255), nullable=True)

    organizations: Mapped[list["OrganizationConnection"]] = relationship(
        back_populates="connection"
    )


class OrganizationConnection(BaseModel):
    """SQLAlchemy model for OrganizationConnection bridge."""

    __tablename__ = "organization_connection"
    __table_args__ = (
        UniqueConstraint(
            "organization_id",
            "connection_id",
            name="uq_organization_connection_org_connection",
        ),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("organization.id"))
    connection_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("connection.id"))

    organization: Mapped[Optional["Organization"]] = relationship(
        back_populates="connections"
    )
    connection: Mapped[Optional["Connection"]] = relationship(
        back_populates="organizations"
    )


class Contract(BaseModel):
    """SQLAlchemy model for Contract."""

    __tablename__ = "contract"

    organization_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("organization.id"))
    payer_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("payer.id"))
    name: Mapped[str | None] = mapped_column(String(255))

    organization: Mapped[Optional["Organization"]] = relationship(
        back_populates="contracts"
    )


class AppUser(BaseModel):
    """SQLAlchemy model for AppUser."""

    __tablename__ = "app_user"

    organization_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("organization.id"))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(255))

    organization: Mapped[Optional["Organization"]] = relationship(
        back_populates="users"
    )
    roles: Mapped[list["UserRole"]] = relationship(
        back_populates="app_user", cascade="all, delete-orphan"
    )


class UserRole(BaseModel):
    """SQLAlchemy model for UserRole."""

    __tablename__ = "user_role"

    app_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("app_user.id"))
    role: Mapped[str] = mapped_column(String(50))

    app_user: Mapped[Optional["AppUser"]] = relationship(back_populates="roles")
