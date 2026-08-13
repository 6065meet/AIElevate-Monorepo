"""PolicyBot API client using the common library_ai_api_client."""

import logging
from typing import Any

from library_ai_api_client.api_client import APIClient

from app.core.config import settings

logger = logging.getLogger(__name__)


class PolicyBotClient:
    """Client for PolicyBot API."""

    def __init__(self):
        """Initialize the PolicyBot client with settings."""
        self.base_url = settings.POLICY_BOT_BASE_URL.rstrip("/")
        self.api_key = settings.POLICY_BOT_API_KEY

        if not self.api_key:
            raise ValueError("POLICY_BOT_API_KEY is not configured")

        logger.info(f"Initialized PolicyBot client with base URL: {self.base_url}")

    async def query_policies(
        self, plan_id: str, cpt_code: str, limit: int = 5000
    ) -> list[dict[str, Any]]:
        """Query policies from PolicyBot for a given plan and CPT code."""
        try:
            # Build the endpoint with query parameters
            endpoint = f"/policies/queryPolicies?plan_id={plan_id}&skip=0&limit={limit}"

            headers = {
                "accept": "application/json",
                "content-type": "application/json",
                "Api-Key": self.api_key,
            }

            payload = {"hcpcs_codes": [cpt_code]}

            logger.info(f"Querying PolicyBot for plan {plan_id}, CPT {cpt_code}")

            async with APIClient(base_url=self.base_url) as client:
                # Don't use params argument, we already built it into the endpoint
                response = await client.post(
                    endpoint, data=payload, headers=headers, timeout=30
                )

                result = response.json()
                policies = result.get("data", [])

                logger.info(f"Retrieved {len(policies)} policies from PolicyBot")
                return policies

        except Exception as e:
            logger.error(f"Error querying PolicyBot API: {str(e)}")
            raise

    async def query_plans(
        self, limit: int = 500, plan_name: str = None
    ) -> list[dict[str, Any]]:
        """Query plans from PolicyBot."""
        async with APIClient(base_url=self.base_url) as client:
            headers = {
                "accept": "application/json",
                "content-type": "application/json",
                "Api-Key": self.api_key,
            }

            params = {"skip": 0, "limit": limit}
            if plan_name:
                params["plan_name"] = plan_name

            logger.info(f"Querying PolicyBot for plans with name filter: '{plan_name}'")

            try:
                response = await client.get(
                    "/plans/queryPlans", headers=headers, params=params, timeout=30
                )
                result = response.json()
                plans = result.get("data", [])

                logger.info(f"Retrieved {len(plans)} plans from PolicyBot")
                return plans

            except Exception as e:
                logger.error(f"Error querying PolicyBot API for plans: {str(e)}")
                raise


# Singleton instance
policybot_client = PolicyBotClient()
