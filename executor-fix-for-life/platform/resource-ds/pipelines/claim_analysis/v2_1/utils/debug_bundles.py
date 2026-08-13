"""Lightweight debug bundle support."""

import json
import logging
from pathlib import Path
from typing import Any, Dict, Optional, Union

logger = logging.getLogger(__name__)


def write_debug_bundle(
    claim_id: Any,
    step_name: str,
    system_prompt: str,
    user_content: str,
    user_payload: Union[Dict[str, Any], str],
    raw_model_text: Optional[str],
    parsed: Optional[Dict[str, Any]],
    validation_error: Optional[str],
    model_name: Optional[str],
    extra: Optional[Dict[str, Any]] = None,
) -> None:
    """Write lightweight debug bundle (optional logging).
    
    Args:
        claim_id: Claim identifier
        step_name: Step name
        system_prompt: System prompt text
        user_content: User content
        user_payload: Original user payload
        raw_model_text: Raw LLM response
        parsed: Parsed JSON response
        validation_error: Validation error message (if failed)
        model_name: Model name
        extra: Additional metadata
    """
    # Lightweight: just log summary
    status = "ERROR" if validation_error else "SUCCESS"
    logger.info(f"[{step_name}] claim={claim_id} status={status} model={model_name}")
    
    if validation_error:
        logger.error(f"[{step_name}] Validation error: {validation_error}")
    
    # Optional: write to file for debugging
    # Uncomment if you want file-based debug bundles
    # try:
    #     debug_dir = Path("./debug") / str(claim_id)
    #     debug_dir.mkdir(parents=True, exist_ok=True)
    #     
    #     bundle = {
    #         "claim_id": claim_id,
    #         "step_name": step_name,
    #         "status": status,
    #         "model_name": model_name,
    #         "system_prompt": system_prompt[:200] + "..." if len(system_prompt) > 200 else system_prompt,
    #         "user_content_length": len(user_content),
    #         "raw_response_length": len(raw_model_text) if raw_model_text else 0,
    #         "validation_error": validation_error,
    #         "extra": extra,
    #     }
    #     
    #     with open(debug_dir / f"{step_name}.json", "w") as f:
    #         json.dump(bundle, f, indent=2)
    # except Exception as e:
    #     logger.warning(f"Failed to write debug bundle: {e}")
