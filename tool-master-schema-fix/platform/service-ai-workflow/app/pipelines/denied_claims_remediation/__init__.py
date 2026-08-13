"""Denied claims remediation pipeline package."""

from __future__ import annotations

import asyncio  # noqa: F401

from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
    ConnectionsServiceUnavailable,
)
from library_ai_executions import ExecutionRecorder

from app.components.gateways.claim_processing import (
    ClaimProcessingElasticFilterNode,
    ClaimProcessingElasticPusherNode,
    ClaimProcessingElasticRetrieverNode,
    ClaimProcessingStatusElasticUpdateNode,
)
from app.observability.haystack_tracer import HaystackExecutionTracer
from app.pipelines.denied_claims_remediation.adapters import (
    ClaimProcessingElasticPusherAdapter,
    DeniedClaimsRetrieverAdapter,
)
from app.pipelines.denied_claims_remediation.factory import (
    register_denied_claims_remediation_pipeline,
)
from app.pipelines.denied_claims_remediation.gates import (
    ClaimsPresenceGate,
    ElasticsearchIndexingWait,
    ExistingClaimsFilterWithFallback,
)
from app.pipelines.denied_claims_remediation.helpers import (
    _maybe_await,
    unified_claim_processor,
)
from app.pipelines.denied_claims_remediation.phase2 import (
    ClaimsProcessor,
    UnprocessedClaimsCollector,
)
from app.pipelines.denied_claims_remediation.pipeline import (
    DeniedClaimsRemediationPipeline,
)

from .athena import AthenaDeniedClaimsRetrieverNode
from .gateways import DeniedClaimsRetrieverNode, VendorAwareDeniedClaimsRetrieverNode

register_denied_claims_remediation_pipeline(DeniedClaimsRemediationPipeline)

__all__ = [
    "ClaimProcessingElasticFilterNode",
    "ClaimProcessingElasticPusherAdapter",
    "ClaimProcessingElasticPusherNode",
    "ClaimProcessingElasticRetrieverNode",
    "ClaimProcessingStatusElasticUpdateNode",
    "ClaimsPresenceGate",
    "ClaimsProcessor",
    "ConnectionsServiceClient",
    "ConnectionsServiceUnavailable",
    "DeniedClaimRemediationPipeline",
    "DeniedClaimsRemediationPipeline",
    "DeniedClaimsRetrieverAdapter",
    "DeniedClaimsRetrieverNode",
    "ElasticsearchIndexingWait",
    "ExecutionRecorder",
    "ExistingClaimsFilterWithFallback",
    "HaystackExecutionTracer",
    "UnprocessedClaimsCollector",
    "AthenaDeniedClaimsRetrieverNode",
    "VendorAwareDeniedClaimsRetrieverNode",
    "_maybe_await",
    "asyncio",
    "unified_claim_processor",
]

DeniedClaimRemediationPipeline = DeniedClaimsRemediationPipeline
