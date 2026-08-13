"""Gateway component for pushing claim notes to claim service."""

import json
from typing import Any, Dict

from haystack import component

from library_ai_logging.logging_config import setup_logging
from library_ai_api_client.api_client import APIClient
from app.core.config import settings

logger = setup_logging()


@component
class ClaimNotesPusherNode:
    """Component to push claim remediation notes to the claim service."""
    
    def __init__(self):
        """Initialize the claim notes pusher node."""
        self.base_url = settings.CLAIMS_SERVICE_URL
    
    @component.output_types(result=Dict[str, Any])
    @component.output_types(result=Dict[str, Any])
    def run(
        self,
        claim_data: Dict[str, Any],
        claim_id: str,
        org_id: str,
        connection_id: str | None = None,
        is_notes: str = "false",
    ) -> Dict[str, Any]:
        """Sync wrapper - raises error as this component requires async."""
        raise NotImplementedError(
            "ClaimNotesPusherNode only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )
    
    @component.output_types(result=Dict[str, Any])
    async def run_async(
        self,
        claim_data: Dict[str, Any],
        claim_id: str,
        org_id: str,
        connection_id: str | None = None,
        is_notes: str = "false",
    ) -> Dict[str, Any]:
        """Push claim notes to claim service if enabled."""
        
        try:
            # Check if notes should be pushed
            if is_notes.lower() != "true":
                logger.info(f"Claim {claim_id}: Notes push disabled (is_notes={is_notes})")
                return {"result": {"status": "skipped", "message": "Notes push disabled"}}
            
            logger.info(f"Claim {claim_id}: Starting notes push to claim service...")
            
            # Build the notes payload
            notes_payload = self._build_notes_payload(claim_data, claim_id, org_id)
            
            # Build the complete request payload
            request_payload = {
                "organization_id": org_id,
                "claim_id": claim_id,
                "notes_data": notes_payload,
                "source": "denial_remediation_pipeline"
            }
            
            if connection_id:
                request_payload["connection_id"] = connection_id
            
            # Make API call using the common APIClient
            async with APIClient(base_url=self.base_url, auth=None) as client:
                endpoint = f"/claims/{claim_id}/notes"
                
                logger.info(f"Pushing notes for claim {claim_id} to {self.base_url}{endpoint}")
                
                response = await client.post(
                    endpoint=endpoint,
                    data=request_payload,
                    headers={
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    }
                )
                
                # Parse response
                response_data = response.json()
                
                logger.info(f"Claim {claim_id}: Notes pushed successfully")
                
                return {
                    "result": {
                        "status": "success",
                        "message": "Notes pushed successfully",
                        "claim_id": claim_id,
                        "org_id": org_id,
                        "service_response": response_data
                    }
                }
            
        except Exception as e:
            logger.error(f"Claim {claim_id}: Failed to push notes - {str(e)}", exc_info=True)
            return {
                "result": {
                    "status": "failed",
                    "message": f"Notes push failed: {str(e)}",
                    "claim_id": claim_id,
                    "org_id": org_id,
                    "error": str(e)
                }
            }
    
    def _build_notes_payload(self, claim_data: Dict[str, Any], claim_id: str, org_id: str) -> Dict[str, Any]:
        """Build the notes payload from processed claim data."""
        try:
            # Extract personId and practiceId from claim_data
            person_id = None
            practice_id = None
            
            # Check different possible locations for patient_encounter data
            if "misc" in claim_data and "patient_encounter" in claim_data["misc"]:
                patient_encounter = claim_data["misc"]["patient_encounter"]
                if isinstance(patient_encounter, list) and len(patient_encounter) > 0:
                    person_id = patient_encounter[0].get("person_id")
                    practice_id = patient_encounter[0].get("practice_id")
            
            # Try encounter field
            if not person_id and "encounter" in claim_data:
                encounter = claim_data.get("encounter", {})
                person_id = encounter.get("person_id")
                practice_id = encounter.get("practice_id")
            
            # Extract recommendation summary
            recommendation_summary = ""
            if "recommendation" in claim_data:
                rec = claim_data["recommendation"]
                if isinstance(rec, dict):
                    recommendation_summary = rec.get("summary", "")
                elif hasattr(rec, "summary"):
                    recommendation_summary = rec.summary
            
            # Extract remediation actions/instructions
            remediation_actions = []
            if "recommendation" in claim_data:
                rec = claim_data["recommendation"]
                if isinstance(rec, dict):
                    if "instructions" in rec:
                        remediation_actions = rec.get("instructions", [])
                    elif "actions" in rec:
                        remediation_actions = rec.get("actions", [])
                elif hasattr(rec, "instructions"):
                    remediation_actions = rec.instructions
                elif hasattr(rec, "actions"):
                    remediation_actions = rec.actions
            
            # Extract service line details
            service_lines_info = []
            if "services" in claim_data:
                for service in claim_data["services"]:
                    service_line_info = {
                        "service_id": service.get("id"),
                        "procedure": service.get("procedure", {}).get("value"),
                        "diagnosis_codes": [dx.get("value") for dx in service.get("diagnosis", [])],
                        "denied_amount": service.get("payment", {}).get("denied_amount", 0),
                        "recommendation": service.get("recommendation", {}).get("instruction", "") if "recommendation" in service else ""
                    }
                    service_lines_info.append(service_line_info)
            
            # Extract confidence score
            confidence_score = claim_data.get("confidence_score", 0.0)
            
            # Extract timestamps
            created_at = claim_data.get("created_at", "")
            updated_at = claim_data.get("updated_at", "")
            
            # Build final payload
            payload = {
                "claim_id": claim_id,
                "org_id": org_id,
                "person_id": str(person_id) if person_id else None,
                "practice_id": str(practice_id) if practice_id else None,
                "notes_summary": recommendation_summary,
                "remediation_actions": remediation_actions,
                "service_lines": service_lines_info,
                "confidence_score": float(confidence_score),
                "created_at": created_at,
                "updated_at": updated_at,
                "metadata": {
                    "source": "denial_remediation_pipeline",
                    "processing_timestamp": created_at,
                    "has_recommendations": len(remediation_actions) > 0,
                    "service_line_count": len(service_lines_info)
                }
            }
            
            logger.debug(f"Claim {claim_id}: Built notes payload")
            return payload
            
        except Exception as e:
            logger.error(f"Claim {claim_id}: Failed to build notes payload - {str(e)}", exc_info=True)
            return {
                "claim_id": claim_id,
                "org_id": org_id,
                "notes_summary": f"Claim remediation completed for claim {claim_id}",
                "error": f"Failed to extract full payload: {str(e)}"
            }