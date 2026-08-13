"""Utility functions for ClaimRetrieval component."""

from typing import Any, Dict, List


def build_es_query(claim_id_number: str) -> Dict[str, Any]:
    """Build Elasticsearch query for fetching claim by claim number.
    
    Args:
        claim_id_number: Business claim number
        
    Returns:
        Elasticsearch query dict
    """
    return {
        "query": {"term": {"claim.claimIdNumber": str(claim_id_number)}},
        "size": 1,
        "_source": ["claim", "clinical", "misc"],
    }


def build_working_memory(elastic_doc: Dict[str, Any]) -> Dict[str, Any]:
    """Build standardized working memory from raw ES document.
    
    Args:
        elastic_doc: Raw ES document with lowercased keys
        
    Returns:
        Structured working memory dict
    """
    service_lines = elastic_doc["claim"]["serviceLines"]
    service_date = service_lines[0]["submission"]["serviceDate"]

    # Build unique CPT codes list with descriptions
    cpt_codes = []
    for service_line in service_lines:
        submission_line = service_line["submission"]
        cpt_code = submission_line["procedureCode"][:5]
        cpt_description = submission_line.get("procedureDescription", "")
        code_and_desc = f"{cpt_code} - {cpt_description}"
        cpt_codes.append(code_and_desc)

    return {
        "service_lines": service_lines,
        "dap": elastic_doc["clinical"]["historical"]["dap"],
        "orders": elastic_doc["clinical"]["historical"]["orders"],
        "phys_ex": elastic_doc["clinical"]["historical"]["physical_exam_history"],
        "hopi": elastic_doc["clinical"]["historical"]["hopi"],
        "procedures": list(set(cpt_codes)),
        "loop2000s": elastic_doc["misc"]["loop2000s"],
        "original_837": elastic_doc["misc"]["original_837"],
        "person_id": elastic_doc["misc"]["patient_encounter"][0]["person_id"],
        "practice_id": elastic_doc["misc"]["patient_encounter"][0]["practice_id"],
        "claim_id_nbr": elastic_doc["claim"]["claimIdNumber"],
        "service_date": service_date,
    }
