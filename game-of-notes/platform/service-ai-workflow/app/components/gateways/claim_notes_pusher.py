"""Gateway component for pushing claim notes to claim service."""

import json
from typing import Any

from haystack import component
from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings

logger = setup_logging()


@component
class ClaimNotesPusherNode:
    """Component to push claim remediation notes to the claim service."""

    def __init__(self):
        """Initialize the claim notes pusher node."""
        self.base_url = settings.CLAIMS_SERVICE_URL

    @component.output_types(result=dict[str, Any])
    def run(
        self,
        claim_data: dict[str, Any],
        claim_id: str,
        org_id: str,
        connection_id: str | None = None,
        is_notes: str = "false",
        master_schema_json: str | None = None,
    ) -> dict[str, Any]:
        """Sync wrapper - raises error as this component requires async."""
        raise NotImplementedError(
            "ClaimNotesPusherNode only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(result=dict[str, Any])
    async def run_async(
        self,
        claim_data: dict[str, Any],
        claim_id: str,
        org_id: str,
        connection_id: str | None = None,
        is_notes: str = "false",
        master_schema_json: str | None = None,
    ) -> dict[str, Any]:
        """Push claim notes to claim service if enabled.

        Args:
            claim_data: Processed claim data from frontend_output
            claim_id: Claim identifier
            org_id: Organization identifier
            connection_id: Database connection identifier
            is_notes: Flag to enable/disable notes push
            master_schema_json: Optional master schema JSON string for
                additional context

        """
        try:
            # Check if notes should be pushed
            if is_notes.lower() != "true":
                logger.info(
                    f"Claim {claim_id}: Notes push skipped (is_notes={is_notes})"
                )
                return {
                    "result": {"status": "skipped", "message": "Notes push disabled"}
                }

            # Build the notes payload in the required format
            request_payload = self._build_notes_payload(
                claim_data=claim_data,
                claim_id=claim_id,
                org_id=org_id,
                connection_id=connection_id,
                master_schema_json=master_schema_json,
            )

            # Make API call using the common APIClient
            async with APIClient(base_url=self.base_url, auth=None) as client:
                endpoint = f"/api/v1/claims/{claim_id}/notes"

                logger.info(
                    f"Pushing notes for claim {claim_id} to {self.base_url}{endpoint}"
                )

                response = await client.post(
                    endpoint=endpoint,
                    data=request_payload,
                    headers={
                        "Content-Type": "application/json",
                        "Accept": "application/json",
                    },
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
                        "service_response": response_data,
                    }
                }

        except Exception as e:
            logger.error(
                f"STAGE 5: Claim {claim_id}: FAILED to push notes - {str(e)}",
                exc_info=True,
            )
            return {
                "result": {
                    "status": "failed",
                    "message": f"Notes push failed: {str(e)}",
                    "claim_id": claim_id,
                    "org_id": org_id,
                    "error": str(e),
                }
            }

    def _build_notes_payload(
        self,
        claim_data: dict[str, Any],
        claim_id: str,
        org_id: str,
        connection_id: str | None = None,
        master_schema_json: str | None = None,
    ) -> dict[str, Any]:
        """Build the notes payload from processed claim data.

        Returns the complete request object with connectionId, createdBy,
        noteContent, and timestamp.
        """
        from datetime import datetime, timezone

        try:
            # Parse master_schema_json and extract person_id and practice_id
            master_schema = json.loads(master_schema_json)
            person_id = master_schema["misc"]["patient_encounter"][0]["person_id"]
            practice_id = master_schema["misc"]["patient_encounter"][0]["practice_id"]

            # Extract claim-level recommendation summary
            claim_recs = claim_data.get("recommendation", {}).get("summary", "")

            # Extract service line recommendations
            all_svc_line_recs = ""
            services = claim_data.get("services", [])
            for service in services:
                recommendation = service.get("recommendation", {})
                procedure_code = recommendation.get("procedure", {}).get("value", "")
                summary = recommendation.get("analysis", {}).get("summary", "")

                if procedure_code or summary:
                    all_svc_line_recs += (
                        f"**Service line recommendation for procedure "
                        f"{procedure_code}:\n\n{summary}\n{'-' * 50}\n"
                    )

            # Build the text field
            text_field = (
                f"Overall claim recommendation: {claim_recs}\n\n{all_svc_line_recs}"
            )

            # Generate timestamp
            timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

            # Build the request object in the required format
            req_object = {
                "connectionId": connection_id or "",
                "createdBy": "ai-system-001",
                "noteContent": {
                    "createTimestamp": timestamp,
                    "createTimestampTz": 0,
                    "createdBy": "0",
                    "deleteInd": "N",
                    "description": "",
                    "lockoutInd": "N",
                    "modifiedBy": "0",
                    "modifyTimestamp": timestamp,
                    "modifyTimestampTz": 0,
                    "personId": str(person_id) if person_id else "0",
                    "practiceId": str(practice_id) if practice_id else "0",
                    "subject": "[Ai]levate - Recommendation Note",
                    "text": text_field,
                },
                "timestamp": timestamp,
            }

            return req_object

        except Exception as e:
            logger.error(
                f"Claim {claim_id}: Failed to build notes payload - {str(e)}",
                exc_info=True,
            )
