import logging
import os
import requests


def main(input_data: dict) -> dict:
    """
    Call Logic App with commit, status, message, and services list.
    LA decides whether to trigger E2E based on status and uses message + services for Slack.

    Input:  { 
        "commit_hash": "...", 
        "pr_number": N,
        "status": "...", 
        "message": "...",
        "services": [...]
    }
    Output: { 
        "success": true/false,
        "e2e_pipeline_id": "12345" (real Azure DevOps build ID from LA response)
    }
    """
    commit_hash = input_data.get('commit_hash')
    pr_number = input_data.get('pr_number')
    status = input_data.get('status')
    message = input_data.get('message')
    services = input_data.get('services', [])

    logic_app_url = os.environ.get('LOGIC_APP_URL')

    if not logic_app_url:
        logging.error("LOGIC_APP_URL not configured")
        return {"success": False, "error": "no_url", "e2e_pipeline_id": "error-no-url"}

    payload = {
        "commit": commit_hash,
        "pr_number": pr_number,
        "status": status,
        "message": message,
        "services": services
    }

    logging.info(f"Calling Logic App for commit {commit_hash}, status={status}")
    logging.info(f"Payload: {payload}")

    try:
        response = requests.post(logic_app_url, json=payload, timeout=30)
        response.raise_for_status()

        # Extract the real E2E pipeline build ID from Logic App response
        # This is the Azure DevOps build number (e.g., "12345")
        result = response.json()
        e2e_pipeline_id = result.get('e2e_pipeline_id', 'unknown')

        logging.info(f"Logic App called successfully for commit {commit_hash}")
        logging.info(f"E2E pipeline build ID: {e2e_pipeline_id}")

        return {
            "success": True,
            "e2e_pipeline_id": str(e2e_pipeline_id)
        }

    except Exception as e:
        logging.error(f"Failed to call Logic App: {str(e)}")
        return {
            "success": False,
            "error": str(e),
            "e2e_pipeline_id": "error"
        }