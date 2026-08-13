"""Clinical notes pipeline components."""

from app.pipelines.clinical_notes.gateways import (
    ClinicalNoteContentRetrieverNode,
    ClinicalNoteMetadataRetrieverNode,
)
from app.pipelines.clinical_notes.processors import ClinicalNoteTextExtractorNode

# Feature flag key for the clinical notes pipeline
PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY = (
    "release-ai-11730-process-single-claim-enhanced"
)

__all__ = [
    "ClinicalNoteMetadataRetrieverNode",
    "ClinicalNoteContentRetrieverNode",
    "ClinicalNoteTextExtractorNode",
    "PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY",
]
