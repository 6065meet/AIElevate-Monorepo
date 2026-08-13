"""Manages interactions with healthcare claims."""

from datetime import datetime, timezone
from typing import Any, Literal

import pyodbc
from fastapi import HTTPException
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging
from sqlalchemy.exc import DBAPIError, OperationalError

from app.core.config import settings
from app.models.claim_notes import (
    CreateNoteRequest,
    CreateNoteResponse,
    DatabaseConnectionConfig,
)
from app.providers.sql import SQLConnectionProvider

try:
    from pydantic_generated_models.claims import Claim
except ImportError as e:
    raise ImportError(
        "Generated models not found. "
        "Please run 'poetry run generate-pydantic-models' first."
    ) from e


class ClaimsManager:
    """Handles persistence logic for healthcare claims."""

    def __init__(self):
        """Initialize ClaimsManager."""
        self.index_name = "claims"
        self.data = DataServiceClient(
            base_url=settings.DATA_SERVICE_URL,
            service_name="service-ai-workflow"
        )
        self.logger = setup_logging("service-ai-workflows")
        self.logger.info("ClaimsManager initialized")

    async def upsert_claim(self, claim: Claim) -> dict:
        """Persist a new healthcare claim to the data service."""
        payload = claim.model_dump(mode="json", exclude_none=True)
        claim_id = payload.get("id")
        org_id = payload.get("organization_id")
        self.logger.info(f"Locating Claim by {org_id} and {claim_id}")
        curr_time = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

        doc_id = await self._get_doc_id_by_org_id_and_claim_id(org_id, claim_id)

        if doc_id:
            self.logger.info(f"Doc found: {doc_id}")
            payload["updated_at"] = curr_time
            payload["updated_at_dt"] = curr_time
            await self.data.update_document(self.index_name, doc_id, payload)
        else:
            self.logger.info("Doc not found, creating new document")
            payload["created_at"] = curr_time
            payload["created_at_dt"] = curr_time
            payload["updated_at"] = curr_time
            payload["updated_at_dt"] = curr_time
            await self.data.create_document(self.index_name, payload)

        return {"success": True}

    async def _get_doc_id_by_org_id_and_claim_id(
        self,
        org_id: str,
        claim_id: str,
    ) -> str | None:
        """Retrieve the document ID for a claim based on org ID and claim ID."""
        query = {
            "query": {
                "bool": {
                    "must": [
                        {"term": {"id": claim_id}},
                        {"term": {"organization_id": org_id}},
                    ]
                }
            }
        }

        result = await self.data.search_docs(self.index_name, query)
        result_docs = result.get("hits", {}).get("hits", [])

        if not result_docs:
            self.logger.warning(
                f"No document found for org_id={org_id} and claim_id={claim_id}"
            )
            return None

        doc_id = result_docs[0]["_id"]
        self.logger.debug(f"Found document ID: {doc_id}")
        return doc_id

    async def get_latest_claim(
        self, by: Literal["updated", "created"] = "updated"
    ) -> dict | None:
        """Return the most recent claim by the given timestamp field.

        Args:
            by: "updated" -> uses updated_at, "created" -> uses created_at

        Returns:
            The claim's _source dict or None if no results.

        """
        field = "updated_at" if by == "updated" else "created_at"
        query = {
            "size": 1,
            "sort": [{field: {"order": "desc"}}],
        }
        result = await self.data.search_docs(self.index_name, query)
        hits = result.get("hits", {}).get("hits", [])

        if not hits:
            self.logger.info(f"No claims found when retrieving latest {by} claim")
            return None

        return hits[0]["_source"]

    async def create_claim_note(
        self, claim_identifier: str, note_request: CreateNoteRequest
    ) -> CreateNoteResponse:
        """Create a new note for a claim via direct SQL execution."""
        try:
            # Get connection configuration from connection service using connection_id
            connection_id = note_request.connection_id

            self.logger.info(
                f"Creating note for claim identifier: {claim_identifier} "
                f"using connection ID: {connection_id}"
            )

            # Fetch connection config from connections service
            connection_config = await self._get_connection_config(connection_id)

            self.logger.debug(
                f"Retrieved connection config for: {connection_config.host}"
            )

            # Get the actual enc_id from the claims table using claim_nbr
            enc_id = await self.get_claim_enc_id(claim_identifier, connection_config)

            if not enc_id:
                self.logger.error(
                    f"Claim with identifier '{claim_identifier}' not found in database"
                )
                raise HTTPException(
                    status_code=404,
                    detail=f"Claim with identifier '{claim_identifier}' not found",
                )

            # Use the note_content directly
            note_content = note_request.note_content

            # Prepare the values for insertion
            values = self._prepare_note_values(enc_id, note_content)

            # Execute the SQL insert
            await self._execute_raw_sql(values, connection_config)

            self.logger.info(
                f"Successfully created note for claim identifier: {claim_identifier}"
            )

            # Return response
            return CreateNoteResponse(
                success=True,
                message="Note created successfully",
            )

        except HTTPException:
            # Re-raise HTTP exceptions as-is
            raise
        except (OperationalError, DBAPIError, pyodbc.Error, ConnectionError) as e:
            # Handle database connection errors specifically
            self.logger.error(
                "Database connection error creating note for "
                f"claim {claim_identifier}: {str(e)}",
                exc_info=True,
            )
            raise HTTPException(
                status_code=503,
                detail="Database connection unavailable. Please try again later.",
            ) from e
        except ValueError as e:
            self.logger.error(
                f"Invalid data format for claim {claim_identifier}: {str(e)}",
                exc_info=True,
            )
            raise HTTPException(status_code=400, detail=str(e)) from e
        except Exception as e:
            self.logger.error(
                "Unexpected error in create_claim_note for "
                f"claim {claim_identifier}: {str(e)}",
                exc_info=True,
            )
            raise HTTPException(status_code=500, detail="Internal server error") from e

    async def _get_connection_config(
        self, connection_id: str
    ) -> DatabaseConnectionConfig:
        """Get database connection configuration from connections service."""
        try:
            connections_service = ConnectionsServiceClient(
                base_url=settings.CONNECTIONS_SERVICE_URL,
                service_name="service-ai-workflow"
            )
            connection_data = await connections_service.get_connection(connection_id)

            # Map the connection service response to DatabaseConnectionConfig
            config_data = connection_data["config"]
            return DatabaseConnectionConfig(
                host=config_data["host"],
                port=config_data["port"],
                user=config_data["user"],
                password=config_data["password"],
                database=config_data["database"],
                type=connection_data["type"],  # Use the connection type from response
            )

        except HTTPException as he:
            # Re-raise HTTP exceptions from connections service
            self.logger.error(
                f"Failed to get connection config for ID {connection_id}: {he.detail}"
            )
            raise
        except Exception as e:
            self.logger.error(
                "Unexpected error getting connection config for ID "
                f"{connection_id}: {str(e)}",
                exc_info=True,
            )
            raise HTTPException(
                status_code=503,
                detail="Connections service unavailable. Please try again later.",
            ) from e

    async def get_claim_enc_id(
        self, claim_identifier: str, connection_config: DatabaseConnectionConfig
    ) -> str | None:
        """Get the enc_id of a claim from the claims table using claim_nbr."""
        try:
            config_dict = connection_config.model_dump()

            self.logger.info(
                f"Attempting to connect to database: {config_dict['host']}:"
                f"{config_dict['port']}, database: {config_dict['database']}, "
                f"user: {config_dict['user']}"
            )

            async with SQLConnectionProvider(config_dict) as db:
                query_conditions = [
                    {
                        "field": "claim_id_nbr",
                        "condition": "equals",
                        "value": claim_identifier,
                    },
                    {
                        "field": "patient_control_nbr",
                        "condition": "equals",
                        "value": claim_identifier,
                    },
                    {
                        "field": "patient_last_name",
                        "condition": "equals",
                        "value": claim_identifier,
                    },
                ]

                for condition in query_conditions:
                    try:
                        self.logger.info(
                            f"Querying claims table with condition: {condition}"
                        )

                        result = await db.query(
                            from_table="dbo.claims",
                            select_fields=["enc_id"],
                            where=condition,
                            limit=1,
                        )

                        self.logger.debug(f"Query result: {result}")

                        if result and len(result) > 0 and result[0].get("enc_id"):
                            enc_id = str(result[0]["enc_id"])
                            log_msg = f"Found enc_id: {enc_id} for claim identifier"
                            self.logger.info(f"{log_msg}: {claim_identifier}")
                            return enc_id
                        else:
                            self.logger.warning(
                                f"No results found for condition: {condition}"
                            )

                    except Exception as e:
                        self.logger.warning(
                            f"Query failed with condition {condition}: {str(e)}"
                        )
                        continue

                self.logger.warning(
                    f"Claim not found with any identifier: {claim_identifier}"
                )
                return None

        except (OperationalError, DBAPIError, pyodbc.Error, ConnectionError) as e:
            self.logger.error(
                "Database connection error for identifier "
                f"{claim_identifier}: {str(e)}",
                exc_info=True,
            )
            return None
        except Exception as e:
            self.logger.error(
                "Unexpected error getting claim enc_id for identifier "
                f"{claim_identifier}: {str(e)}",
                exc_info=True,
            )
            return None

    def _prepare_note_values(self, enc_id: str, note_content) -> dict:
        """Prepare the values for the note insertion."""
        # Convert string IDs to integers with fallback values
        try:
            created_by = int(note_content.created_by)
        except (ValueError, TypeError):
            created_by = 0  # Default fallback value

        try:
            modified_by = int(note_content.modified_by)
        except (ValueError, TypeError):
            modified_by = 0  # Default fallback value

        try:
            lockout_user_id = (
                int(note_content.lockout_user_id)
                if note_content.lockout_user_id
                else None
            )
        except (ValueError, TypeError):
            lockout_user_id = None

        values = {
            "practice_id": note_content.practice_id,
            "enc_id": enc_id,  # Use the enc_id from the claims table
            "create_timestamp": note_content.create_timestamp,
            "subject": note_content.subject,
            "textdata": note_content.text,
            "description": note_content.description,
            "person_id": note_content.person_id,
            "delete_ind": note_content.delete_ind,
            "created_by": created_by,
            "modified_by": modified_by,
            "modify_timestamp": note_content.modify_timestamp,
            "lockout_user_id": lockout_user_id,
            "lockout_ind": note_content.lockout_ind,
            "create_timestamp_tz": note_content.create_timestamp_tz,
            "modify_timestamp_tz": note_content.modify_timestamp_tz,
        }

        self.logger.debug(f"Prepared note values: {values}")
        return values

    async def _execute_raw_sql(
        self, values: dict, connection_config: DatabaseConnectionConfig
    ) -> Any:
        """Execute insert using SQLConnectionProvider's insert method."""
        config_dict = connection_config.model_dump()

        try:
            async with SQLConnectionProvider(config_dict) as db:
                result = await db.insert(
                    into_table="dbo.encounter_notes", values=values
                )
                self.logger.info(f"Insert result: {result}")
                return result

        except Exception as e:
            # Check if it's an integrity error first
            if hasattr(e, "args") and len(e.args) > 0:
                error_str = str(e.args[0])
                if "2627" in error_str or "PRIMARY KEY constraint" in error_str:
                    self.logger.error(f"Duplicate note found: {str(e)}")
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "A note with these details already exists. "
                            "Please use a unique timestamp."
                        ),
                    ) from e

            # Then check for connection errors
            if isinstance(e, (OperationalError, DBAPIError, ConnectionError)):
                self.logger.error(f"Database connection error: {str(e)}")
                raise HTTPException(
                    status_code=503, detail="Database connection unavailable"
                ) from e

            # Then check for other pyodbc errors
            if isinstance(e, pyodbc.Error):
                self.logger.error(f"Database error: {str(e)}")
                raise HTTPException(
                    status_code=500, detail="Database operation failed"
                ) from e

            # Default case
            self.logger.error(f"Unexpected error: {str(e)}")
            raise HTTPException(status_code=500, detail="Internal server error") from e