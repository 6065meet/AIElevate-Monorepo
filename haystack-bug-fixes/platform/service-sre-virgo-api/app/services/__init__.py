"""Services package."""

from app.services.candidate_service import CandidateService, get_candidate_service

__all__ = [
    "CandidateService",
    "get_candidate_service",
]
