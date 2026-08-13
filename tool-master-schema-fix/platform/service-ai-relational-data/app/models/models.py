"""Explicit SQLAlchemy models for the application.

This module aggregates all domain models for ORM querying.
"""

from app.models.domain.audit import (
    ClaimLogEvent,
    Execution,
    ExecutionSnapshot,
    ExecutionStep,
)
from app.models.domain.claims import (
    Carc,
    Claim,
    ClaimRecommendation,
    ClaimService,
    Encounter,
    Patient,
    Payer,
    Provider,
    Rarc,
    ServiceAdjustment,
    ServiceCoverage,
    ServiceDiagnosis,
    ServiceRecommendation,
)
from app.models.domain.platform import (
    AppUser,
    Connection,
    Contract,
    Organization,
    OrganizationConnection,
    UserRole,
)
from app.models.domain.seed_models import (
    AuthenticationConfiguration,
    ConnectionConfiguration,
    EhrVendor,
    MedicalCode,
    OnboardingStep,
    Role,
    SecuritySetting,
    Tool,
    TruepayPayer,
)

__all__ = [
    "Carc",
    "Claim",
    "ClaimRecommendation",
    "ClaimService",
    "Encounter",
    "Patient",
    "Payer",
    "Provider",
    "Rarc",
    "ServiceAdjustment",
    "ServiceCoverage",
    "ServiceDiagnosis",
    "ServiceRecommendation",
    "AppUser",
    "Connection",
    "Contract",
    "Organization",
    "OrganizationConnection",
    "UserRole",
    "Execution",
    "ExecutionStep",
    "ExecutionSnapshot",
    "ClaimLogEvent",
    "AuthenticationConfiguration",
    "ConnectionConfiguration",
    "EhrVendor",
    "MedicalCode",
    "OnboardingStep",
    "Role",
    "SecuritySetting",
    "Tool",
    "TruepayPayer",
]
