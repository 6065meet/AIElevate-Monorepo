"""Request/response models for Claim Service endpoints."""

from datetime import datetime

from pydantic import BaseModel, Field, field_validator


class NoteContent(BaseModel):
    """Content payload for claim note creation."""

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
        ..., alias="createdBy", description="User who created the note"
    )
    modified_by: str = Field(
        ..., alias="modifiedBy", description="User who last modified the note"
    )
    modify_timestamp: datetime = Field(
        ..., alias="modifyTimestamp", description="Modification timestamp"
    )
    lockout_user_id: str | None = Field(
        None,
        alias="lockoutUserId",
        description="Lockout user ID",
    )
    lockout_ind: str = Field(
        ..., alias="lockoutInd", description="Lockout indicator (1 character)"
    )
    create_timestamp_tz: int = Field(
        ..., alias="createTimestampTz", description="Creation timezone offset"
    )
    modify_timestamp_tz: int = Field(
        ..., alias="modifyTimestampTz", description="Modification timezone offset"
    )

    @field_validator("practice_id")
    @classmethod
    def validate_practice_id_length(cls, value: str) -> str:
        return value[:4] if len(value) > 4 else value

    @field_validator("subject")
    @classmethod
    def validate_subject_length(cls, value: str) -> str:
        return value[:40] if len(value) > 40 else value

    @field_validator("description")
    @classmethod
    def validate_description_length(cls, value: str) -> str:
        return value[:2000] if len(value) > 2000 else value

    @field_validator("delete_ind", "lockout_ind")
    @classmethod
    def validate_indicator_length(cls, value: str) -> str:
        return value[:1] if len(value) > 1 else value

    model_config = {"populate_by_name": True}


class CreateNoteRequest(BaseModel):
    """Request model for creating a claim note."""

    note_content: NoteContent = Field(
        ..., alias="noteContent", description="Content of the note"
    )
    created_by: str = Field(
        ..., alias="createdBy", description="User/system that created the note request"
    )
    timestamp: datetime = Field(..., description="When the note was created")
    connection_id: str = Field(
        ...,
        alias="connectionId",
        description="Connection configuration ID",
    )

    model_config = {"populate_by_name": True}


class CreateNoteResponse(BaseModel):
    """Response model for creating a claim note."""

    success: bool = Field(..., description="Whether the note was created")
    message: str = Field(..., description="Status message")

    model_config = {"populate_by_name": True}
