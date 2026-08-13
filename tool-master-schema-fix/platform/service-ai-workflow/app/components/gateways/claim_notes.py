"""Gateway component for pushing claim notes to claim service."""

import json
from datetime import datetime, timezone
from typing import Any

from library_ai_claim_client.claim_service_client import ClaimServiceClient
from library_ai_claim_client.models import CreateNoteRequest, NoteContent
from library_ai_logging.logging_config import setup_logging
from pydantic_generated_models.master_schema import MasterSchema

from app.observability import described_component as component
from app.utils.master_schema_normalization import normalize_master_schema_payload

logger = setup_logging()


@component
class ClaimNotesPusherNode:
    """Component to push claim remediation notes to the claim service."""

    def __init__(self):
        """Initialize the claim notes pusher node."""
        self.claim_client = ClaimServiceClient()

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
            note_request = self._build_notes_payload(
                claim_data=claim_data,
                claim_id=claim_id,
                org_id=org_id,
                connection_id=connection_id,
                master_schema_json=master_schema_json,
            )

            logger.info(f"Pushing notes for claim {claim_id} via claim client")
            response = await self.claim_client.create_claim_note(
                claim_id=claim_id,
                note_request=note_request,
            )

            logger.info(f"Claim {claim_id}: Notes pushed successfully")

            return {
                "result": {
                    "status": "success",
                    "message": "Notes pushed successfully",
                    "claim_id": claim_id,
                    "org_id": org_id,
                    "service_response": response.model_dump(mode="json"),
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

    def _parse_master_schema(self, master_schema_json: str | None) -> MasterSchema:
        """Parse master schema JSON and normalize legacy payload variants."""
        if not master_schema_json:
            raise ValueError("master_schema_json is required")

        payload = json.loads(master_schema_json)
        normalize_master_schema_payload(payload)
        return MasterSchema.model_validate(payload)

    def _build_notes_payload(
        self,
        claim_data: dict[str, Any],
        claim_id: str,
        org_id: str,
        connection_id: str | None = None,
        master_schema_json: str | None = None,
    ) -> dict[str, Any]:
        """Build the notes payload from processed claim data."""
        try:
            parsed_master_schema = self._parse_master_schema(master_schema_json)
            patient_encounters = (
                parsed_master_schema.misc.patient_encounter
                if parsed_master_schema.misc
                else None
            )
            if not patient_encounters:
                raise ValueError("master_schema.misc.patient_encounter is required")

            patient_encounter = patient_encounters[0]
            person_id = patient_encounter.person_id
            practice_id = patient_encounter.practice_id

            # Extract claim-level recommendation summary
            claim_recommendation = claim_data.get("recommendation") or {}
            claim_recs = claim_recommendation.get("summary", "")

            # Extract service line recommendations
            all_svc_line_recs = ""
            services = claim_data.get("services", [])
            for service in services:
                recommendation = service.get("recommendation") or {}
                procedure = recommendation.get("procedure") or {}
                analysis = recommendation.get("analysis") or {}
                procedure_code = procedure.get("value", "")
                summary = analysis.get("summary", "")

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
            timestamp = datetime.now(timezone.utc)

            note_content = NoteContent(
                practice_id=str(practice_id) if practice_id else "0",
                create_timestamp=timestamp,
                subject="[Ai]levate - Recommendation Note",
                text=text_field,
                description="",
                person_id=str(person_id) if person_id else "0",
                delete_ind="N",
                created_by="0",
                modified_by="0",
                modify_timestamp=timestamp,
                lockout_user_id=None,
                lockout_ind="N",
                create_timestamp_tz=0,
                modify_timestamp_tz=0,
            )

            return CreateNoteRequest(
                note_content=note_content,
                created_by="ai-system-001",
                timestamp=timestamp,
                connection_id=connection_id or "",
            )

        except Exception as e:
            logger.error(
                f"Claim {claim_id}: Failed to build notes payload - {str(e)}",
                exc_info=True,
            )
            raise ValueError(
                f"Failed to build notes payload for claim {claim_id}: {str(e)}"
            ) from e
