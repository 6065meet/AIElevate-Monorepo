"""Claim Analysis Pipeline v1.

Production-ready Haystack pipeline for analyzing denied healthcare claims
and recommending remediation strategies.
"""

__version__ = "1.0.0"

# Gateway components
from .components.claim_retrieval.component import ClaimRetrieval
from .components.denial_analyzer.component import DenialAnalyzer

# Claim-level components
from .components.coverage_evaluator.component import CoverageEvaluator
from .components.clinical_context_analyzer.component import ClinicalContextAnalyzer
from .components.policy_summarizer.component import PolicySummarizer

# Line-level components
from .components.clinical_images_analyzer.component import ClinicalImagesAnalyzer
from .components.service_line_recommender.component import ServiceLineRecommender
from .components.policy_verificator.component import PolicyVerificator
from .components.consensus_mediator.component import ConsensusMediator

# Main orchestrator
from .main import ClaimAnalysisOrchestrator

__all__ = [
    # Gateway
    "ClaimRetrieval",
    "DenialAnalyzer",
    # Claim-level
    "CoverageEvaluator",
    "ClinicalContextAnalyzer",
    "PolicySummarizer",
    # Line-level
    "ClinicalImagesAnalyzer",
    "ServiceLineRecommender",
    "PolicyVerificator",
    "ConsensusMediator",
    # Orchestrator
    "ClaimAnalysisOrchestrator",
]
