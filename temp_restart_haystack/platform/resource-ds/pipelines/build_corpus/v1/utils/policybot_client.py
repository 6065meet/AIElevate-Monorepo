import os
import logging
import requests
from typing import List, Dict, Any, Optional


class PolicyBotInput:
    """
    Handles interactions with the PolicyBot API to fetch Payers, Plans, and Policies.
    """

    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("POLICYBOT_API_KEY")
        if not self.api_key:
            logging.warning("PolicyBotInput: No API Key provided. API calls will fail.")

        self.base_url = os.getenv("POLICYBOT_BASE_URL")
        self.headers = {
            "accept": "application/json",
            "content-type": "application/json",
            "Api-Key": self.api_key,
        }

    def fetch_plans(self, limit: int = 500) -> List[Dict[str, Any]]:
        """Fetches available plans."""
        if not self.base_url:
            logging.error("PolicyBotInput: POLICYBOT_BASE_URL not set.")
            return []

        url = f"{self.base_url}/plans/queryPlans?skip=0&limit={limit}"
        try:
            logging.info(f"Fetching plans from {url}")
            resp = requests.get(url, headers=self.headers, timeout=5)
            resp.raise_for_status()
            return resp.json().get("data", [])
        except Exception as e:
            logging.error(f"Error fetching plans: {e}")
            return []
