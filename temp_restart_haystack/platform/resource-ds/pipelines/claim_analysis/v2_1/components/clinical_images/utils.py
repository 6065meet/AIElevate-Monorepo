"""Utility functions for Clinical Images Agent."""

from typing import Any, Dict, List

import logging


logger = logging.getLogger(__name__)


def extract_diagnosis_codes_from_working_memory(working_memory: Dict[str, Any]) -> List[str]:
    """Extract all unique diagnosis codes from service lines.
    
    Args:
        working_memory: Claim data with service_lines
        
    Returns:
        List of unique diagnosis codes
    """
    diagnosis_codes = set()
    
    service_lines = working_memory.get("service_lines", [])
    for line in service_lines:
        submission = line.get("submission", {})
        codes = submission.get("diagnosisCodes", [])
        for c in codes:
            if isinstance(c, dict):
                code_str = c.get("code")
                if code_str:
                    diagnosis_codes.add(code_str)
            elif isinstance(c, str):
                diagnosis_codes.add(c)
    
    return list(diagnosis_codes)


def extract_cpt_codes_from_working_memory(working_memory: Dict[str, Any]) -> List[str]:
    """Extract all unique CPT codes from service lines.
    
    Args:
        working_memory: Claim data with service_lines
        
    Returns:
        List of unique CPT codes
    """
    cpt_codes = set()
    
    service_lines = working_memory.get("service_lines", [])
    for line in service_lines:
        submission = line.get("submission", {})
        cpt = submission.get("procedureCode")
        if cpt:
            cpt_codes.add(cpt)
    
    return list(cpt_codes)
