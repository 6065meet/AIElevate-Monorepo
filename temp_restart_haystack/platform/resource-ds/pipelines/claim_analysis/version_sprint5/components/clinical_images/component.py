"""Clinical Images Agent - Analyzes pre-extracted clinical imaging text from working memory."""

import json
from typing import Any, Dict, List, Optional

from haystack import component

import logging
from utils.llm_client import LLMClientQwen3Azure

from .models import ClinicalImagesAnalysis
from .prompts import ClinicalImagesPrompts
from .utils import (
    extract_cpt_codes_from_working_memory,
    extract_diagnosis_codes_from_working_memory,
)

logger = logging.getLogger(__name__)


@component
class ClinicalImages:
    """Analyzes clinical imaging documentation using pre-extracted text from working memory.

    Text extraction (SQL lookup, Azure Blob download, MCP OCR) is performed by an
    upstream pipeline step which stores a ClinicalImagesResult dict under
    working_memory["clinical_images"].  This component reads that pre-extracted text
    and runs the LLM analysis on it.

    Inputs:
    - working_memory (dict): Must contain a "clinical_images" key with the
      ClinicalImagesResult produced by the upstream extraction step.

    Outputs:
    - analysis (dict): ClinicalImagesAnalysis results
    - pdf_texts (dict): {image_id: extracted_text} map (for debug bundle)
    - errors (Optional[str]): Any errors encountered
    """

    def __init__(self):
        """Initialize ClinicalImages agent."""
        self.llm_client = LLMClientQwen3Azure()
        self.prompts = ClinicalImagesPrompts()

    @component.output_types(
        analysis=Dict[str, Any],
        pdf_texts=Dict[str, str],
        errors=Optional[str],
    )
    def run(
        self,
        working_memory: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Run clinical images analysis using pre-extracted text from working memory.

        Args:
            working_memory: Claim data; must contain "clinical_images" key with
                            the upstream ClinicalImagesResult.

        Returns:
            Dictionary with analysis, pdf_texts, and errors.
        """
        try:
            # Read pre-extracted clinical images result from working memory
            clinical_images_raw = working_memory.get("clinical_images", {})

            upstream_status = clinical_images_raw.get("status", "no_data")
            upstream_message = clinical_images_raw.get("message", "")
            images: List[Dict[str, Any]] = clinical_images_raw.get("images", [])
            stats: Dict[str, Any] = clinical_images_raw.get("stats", {})

            # Early exit: no data or complete failure upstream
            if upstream_status in ("no_data", "failed") or not images:
                logger.info(
                    f"Upstream clinical images status='{upstream_status}', skipping LLM analysis. "
                    f"Message: {upstream_message}"
                )
                return {
                    "analysis": {
                        "enc_ids_analyzed": [],
                        "pdfs_processed": 0,
                        "images_extracted": stats.get("image_records_found", 0),
                        "analysis": upstream_message
                        or "No clinical imaging data available from upstream extraction step.",
                        "documentation_quality": "LOW",
                        "supports_medical_necessity": False,
                        "key_findings": [],
                    },
                    "pdf_texts": {},
                    "errors": None,
                }

            # Filter to successfully extracted images only
            successful_images = [
                img
                for img in images
                if img.get("status") == "success"
                and img.get("extracted_text", "").strip()
            ]

            if not successful_images:
                logger.info(
                    "No successfully extracted image texts found in working memory"
                )
                return {
                    "analysis": {
                        "enc_ids_analyzed": list(
                            {img["enc_id"] for img in images if img.get("enc_id")}
                        ),
                        "pdfs_processed": 0,
                        "images_extracted": stats.get(
                            "image_records_found", len(images)
                        ),
                        "analysis": f"Found {len(images)} imaging records but none yielded extractable text. Unable to assess documentation quality.",
                        "documentation_quality": "LOW",
                        "supports_medical_necessity": False,
                        "key_findings": [],
                    },
                    "pdf_texts": {},
                    "errors": None,
                }

            # Build pdf_texts map and derive enc_ids from the image records themselves
            pdf_texts: Dict[str, str] = {
                img["image_id"]: img["extracted_text"] for img in successful_images
            }
            enc_ids: List[str] = list(
                {img["enc_id"] for img in successful_images if img.get("enc_id")}
            )
            images_extracted: int = stats.get("image_records_found", len(images))

            logger.info(
                f"Using {len(pdf_texts)} pre-extracted PDFs across {len(enc_ids)} encounters "
                f"for LLM analysis"
            )

            # Pull claim context for prompt
            diagnosis_codes = extract_diagnosis_codes_from_working_memory(
                working_memory
            )
            cpt_codes = extract_cpt_codes_from_working_memory(working_memory)

            # Combine texts with image metadata headers
            combined_pdf_text = "\n\n---\n\n".join(
                f"[Image ID: {img['image_id']} | Enc: {img.get('enc_id', '')} | {img.get('image_desc', '')}]\n{img['extracted_text']}"
                for img in successful_images
            )

            # Format LLM prompt
            user_message = self.prompts.user_template.format(
                enc_ids=json.dumps(enc_ids),
                pdf_text=combined_pdf_text,
                cpt_codes=json.dumps(cpt_codes),
                diagnosis_codes=json.dumps(diagnosis_codes),
            )

            # Call LLM
            logger.info(
                f"Analyzing {len(pdf_texts)} pre-extracted PDFs for clinical imaging context"
            )

            response = self.llm_client.generate_structured_output(
                system_message=self.prompts.system,
                user_message=user_message,
                response_model=ClinicalImagesAnalysis,
                temperature=0.3,
            )

            # Validate response
            if not isinstance(response, ClinicalImagesAnalysis):
                logger.error(f"Invalid response type: {type(response)}")
                return {
                    "analysis": {
                        "enc_ids_analyzed": enc_ids,
                        "pdfs_processed": len(pdf_texts),
                        "images_extracted": images_extracted,
                        "analysis": "Failed to generate analysis due to invalid response format.",
                        "documentation_quality": "LOW",
                        "supports_medical_necessity": False,
                        "key_findings": [],
                    },
                    "pdf_texts": pdf_texts,
                    "errors": "Invalid LLM response format",
                }

            # Populate counts from working memory stats
            response.enc_ids_analyzed = enc_ids
            response.pdfs_processed = len(pdf_texts)
            response.images_extracted = images_extracted

            return {
                "analysis": response.model_dump(),
                "pdf_texts": pdf_texts,
                "errors": None,
            }

        except Exception as e:
            error_msg = f"Clinical images analysis failed: {str(e)}"
            logger.error(error_msg, exc_info=True)
            return {
                "analysis": {
                    "enc_ids_analyzed": [],
                    "pdfs_processed": 0,
                    "images_extracted": 0,
                    "analysis": f"Analysis failed due to error: {str(e)}",
                    "documentation_quality": "LOW",
                    "supports_medical_necessity": False,
                    "key_findings": [],
                },
                "pdf_texts": {},
                "errors": error_msg,
            }
