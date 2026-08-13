"""Claim Analysis Pipeline version_sprint5.

Production-ready pipeline for analyzing denied healthcare claims and
recommending remediation strategies via tool-enabled policy verification.
"""

__version__ = "2.1.0"

# Retrieval
from .components.claim_retrieval.component import ClaimRetrieval

# Denial triage
from .components.denial_analyzer.component import DenialAnalyzer

# Policy coverage
from .components.coverage_evaluator.component import CoverageEvaluator

# ICD-10 analysis
from .components import ICD10Analyzer


# Clinical context extraction (runs sequentially)
from .components.clinical_hopi.component import ClinicalHOPI
from .components.clinical_physical_exam.component import ClinicalPhysicalExam
from .components.clinical_dap.component import ClinicalDAP
from .components.clinical_orders.component import ClinicalOrders
from .components.clinical_images.component import ClinicalImages

# Service line recommendation (with inline tool-calling policy verification)
from .components.service_line_recommender.component import ServiceLineRecommender

# Main orchestrator
from .run_full_pipeline import ClaimAnalysisOrchestrator

__all__ = [
    # Retrieval
    "ClaimRetrieval",
    # Denial triage
    "DenialAnalyzer",
    # Policy coverage
    "CoverageEvaluator",
    # ICD-10 analysis
    "ICD10Analyzer",
    # Clinical context extraction (sequential)
    "ClinicalHOPI",
    "ClinicalPhysicalExam",
    "ClinicalDAP",
    "ClinicalOrders",
    "ClinicalImages",
    # Recommendation
    "ServiceLineRecommender",
    # Orchestrator
    "ClaimAnalysisOrchestrator",
]
