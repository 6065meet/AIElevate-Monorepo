"""Models for Claim Notes."""

from datetime import datetime

from pydantic import BaseModel, Field, field_validator


class DatabaseConnectionConfig(BaseModel):
    """Database connection configuration model - for internal use only."""

    host: str = Field(..., description="Database host")
    port: int = Field(..., description="Database port")
    user: str = Field(..., description="Database user")
    password: str = Field(..., description="Database password")
    database: str = Field(..., description="Database name")
    type: str = Field("mssql", description="Database type")

    class Config:
        """Configuration for DatabaseConnectionConfig."""

        json_schema_extra = {
            "example": {
                "host": "localhost",
                "port": 1433,
                "user": "sa",
                "password": "password",
                "database": "NextGen",
                "type": "mssql",
            }
        }


class NoteContent(BaseModel):
    """Content model for the note containing all SQL insert fields."""

    practice_id: str = Field(
        ..., alias="practiceId", description="Practice/organization ID (4 characters)"
    )
    create_timestamp: datetime = Field(
        ..., alias="createTimestamp", description="Creation timestamp"
    )
    subject: str = Field(..., description="Subject of the note (max 40 characters)")
    text: str = Field(..., description="Content of the note")
    description: str = Field(
        ..., description="Description of the note (max 2000 characters)"
    )
    person_id: str = Field(
        ..., alias="personId", description="Person ID associated with the note"
    )
    delete_ind: str = Field(
        ..., alias="deleteInd", description="Delete indicator (1 character)"
    )
    created_by: str = Field(
        ...,
        alias="createdBy",
        description="User who created the note (will be converted to int)",
    )
    modified_by: str = Field(
        ...,
        alias="modifiedBy",
        description="User who last modified the note (will be converted to int)",
    )
    modify_timestamp: datetime = Field(
        ..., alias="modifyTimestamp", description="Modification timestamp"
    )
    lockout_user_id: str | None = Field(
        None,
        alias="lockoutUserId",
        description="Lockout user ID (will be converted to int)",
    )
    lockout_ind: str = Field(
        ..., alias="lockoutInd", description="Lockout indicator (1 character)"
    )
    create_timestamp_tz: int = Field(
        ...,
        alias="createTimestampTz",
        description="Creation timestamp with timezone offset",
    )
    modify_timestamp_tz: int = Field(
        ...,
        alias="modifyTimestampTz",
        description="Modification timestamp with timezone offset",
    )

    @field_validator("practice_id")
    @classmethod
    def validate_practice_id_length(cls, v):
        """Ensure practice_id is at most 4 characters."""
        if len(v) > 4:
            return v[:4]
        return v

    @field_validator("subject")
    @classmethod
    def validate_subject_length(cls, v):
        """Ensure subject is at most 40 characters."""
        if len(v) > 40:
            return v[:40]
        return v

    @field_validator("description")
    @classmethod
    def validate_description_length(cls, v):
        """Ensure description is at most 2000 characters."""
        if len(v) > 2000:
            return v[:2000]
        return v

    @field_validator("delete_ind", "lockout_ind")
    @classmethod
    def validate_indicator_length(cls, v):
        """Ensure indicators are at most 1 character."""
        if len(v) > 1:
            return v[:1]
        return v

    class Config:
        """Configuration for the NoteContent model."""

        populate_by_name = True
        json_schema_extra = {
            "example": {
                "practiceId": "0001",
                "createTimestamp": "2025-08-11T16:08:40.333",
                "subject": "AI Recommendation",
                "text": "AI recommends approving this claim based on pattern analysis",
                "description": "This is a note provided by Ailevate's AI",
                "personId": "7986F921-2A26-42BA-A381-C8701930EC18",
                "deleteInd": "N",
                "createdBy": "540",
                "modifiedBy": "540",
                "modifyTimestamp": "2025-08-11T16:08:40.333",
                "lockoutUserId": None,
                "lockoutInd": "N",
                "createTimestampTz": 0,
                "modifyTimestampTz": 0,
            }
        }


class CreateNoteRequest(BaseModel):
    """Request model for creating a claim note."""

    note_content: NoteContent = Field(
        ..., alias="noteContent", description="Content of the note with all SQL fields"
    )
    created_by: str = Field(
        ..., alias="createdBy", description="User ID or system that created the note"
    )
    timestamp: datetime = Field(..., description="When the note was created")
    connection_id: str = Field(
        ...,
        alias="connectionId",
        description="ID of the database connection configuration",
    )

    class Config:
        """Configuration for the CreateNoteRequest model."""

        populate_by_name = True
        json_schema_extra = {
            "example": {
                "noteContent": {
                    "practiceId": "0001",
                    "createTimestamp": "2025-08-11T16:08:40.333",
                    "subject": "AI Recommendation",
                    "text": "AI recommends approving this claim based on analysis",
                    "description": "This is a note provided by Ailevate's AI",
                    "personId": "7986F921-2A26-42BA-A381-C8701930EC18",
                    "deleteInd": "N",
                    "createdBy": "540",
                    "modifiedBy": "540",
                    "modifyTimestamp": "2025-08-11T16:08:40.333",
                    "lockoutUserId": None,
                    "lockoutInd": "N",
                    "createTimestampTz": 0,
                    "modifyTimestampTz": 0,
                },
                "createdBy": "ai-system-001",
                "timestamp": "2023-10-15T14:30:00Z",
                "connectionId": "conn-12345",
            }
        }


class CreateNoteResponse(BaseModel):
    """Response model for creating a claim note."""

    success: bool = Field(..., description="Whether the note was created successfully")
    message: str = Field(..., description="Status message")

    class Config:
        """Configuration for the CreateNoteResponse model."""

        populate_by_name = True
        json_schema_extra = {
            "example": {
                "success": True,
                "message": "Note created successfully",
            }
        }
