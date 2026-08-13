"""Pydantic models for Clinical Images Component.

Defines the output schema for the clinical image retrieval pipeline stage.
Each fetched image record includes encounter context, storage metadata,
a direct link to the PDF blob, and the raw extracted text.
"""

from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class ClinicalImage(BaseModel):
    """A single clinical image record retrieved and processed for an encounter."""

    model_config = ConfigDict(extra="ignore")

    enc_id: str = Field(
        ...,
        description="Encounter ID this image is associated with.",
    )
    image_id: str = Field(
        ...,
        description="Unique image identifier from the patient_images table.",
    )
    image_desc: str = Field(
        default="",
        description="Human-readable description of the image (e.g., 'Operative Report').",
    )
    pdf_url: str = Field(
        ...,
        description="Direct URL to the PDF in Azure Blob Storage.",
    )
    extracted_text: str = Field(
        default="",
        description="Full text extracted from the PDF via MCP. Empty if extraction failed.",
    )
    status: Literal["success", "failed"] = Field(
        ...,
        description="Extraction status: 'success' if text was extracted, 'failed' otherwise.",
    )
    error: Optional[str] = Field(
        None,
        description="Error message if extraction failed, None on success.",
    )
    total_pages: int = Field(
        default=0,
        description="Total number of pages in the PDF (available on success).",
    )
    create_timestamp: Optional[str] = Field(
        None,
        description="Timestamp when the image record was created in the source system.",
    )
    person_id: Optional[str] = Field(
        None,
        description="Patient/person identifier linked to this image.",
    )


class ClinicalImagesStats(BaseModel):
    """Processing statistics for a clinical images retrieval run."""

    model_config = ConfigDict(extra="ignore")

    enc_ids_requested: int = Field(
        ...,
        description="Number of unique enc_ids submitted for lookup.",
    )
    image_records_found: int = Field(
        ...,
        description="Total image records returned from the SQL query.",
    )
    pdfs_attempted: int = Field(
        default=0,
        description="Number of PDFs for which extraction was attempted.",
    )
    pdfs_extracted: int = Field(
        default=0,
        description="Number of PDFs from which text was successfully extracted.",
    )
    pdfs_failed: int = Field(
        default=0,
        description="Number of PDFs where extraction failed.",
    )


class ClinicalImagesResult(BaseModel):
    """Output of the ClinicalImagesComponent.

    Contains all image records fetched and processed for the supplied enc_ids,
    along with processing statistics.
    """

    model_config = ConfigDict(extra="ignore")

    images: list[ClinicalImage] = Field(
        default_factory=list,
        description="List of clinical image records, one per image found in SQL.",
    )
    stats: ClinicalImagesStats = Field(
        ...,
        description="Processing statistics for this run.",
    )
    status: Literal["success", "partial", "failed", "no_data"] = Field(
        ...,
        description=(
            "'success': at least one PDF extracted; "
            "'partial': some extracted, some failed; "
            "'failed': images found but none extracted; "
            "'no_data': no image records found for the given enc_ids."
        ),
    )
    message: Optional[str] = Field(
        None,
        description="Human-readable status summary or error description.",
    )
