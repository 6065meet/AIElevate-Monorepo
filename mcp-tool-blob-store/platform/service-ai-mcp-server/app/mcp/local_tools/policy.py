"""Policy selection tools: patient context + policy filtering + LLM reasoning."""

import os
from typing import Any

import requests
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)

from app.providers.base import BaseConnectionProvider
from app.providers.utils import get_data_connector

from .base import BaseLocalToolSet, JsonToolMixin


class PolicySelectionTools(BaseLocalToolSet, JsonToolMixin):
    """Tools for selecting the best medical policy for a claim."""

    def __init__(self, mcp):
        """Initialize policy tools and required service clients.

        Args:
            mcp: MCP server instance used for tool registration.

        """
        super().__init__(mcp)
        self.connection_service = ConnectionsServiceClient()

    # ---------- registration ----------

    def register(self) -> None:
        """Register all MCP tools exposed by this class."""
        self._register_select_policy()

    # ---------- internal helpers ----------

    async def _get_elastic_provider(
        self, connection_id: str
    ) -> BaseConnectionProvider:
        """Resolve an Elasticsearch provider via the Connections Service."""
        connection = await self.connection_service.get_connection(connection_id)
        connection["config"]["type"] = connection.get("type", "")
        config = connection.get("config", {})
        provider_cls = get_data_connector(config["type"])
        return provider_cls(config)

    async def _fetch_patient(
        self,
        *,
        connection_id: str,
        patient_id: str,
    ) -> dict:
        """Fetch patient document from master_schema using Elasticsearch provider."""
        query_body = {
            "query": {
                "bool": {
                    "must": [
                        {"term": {"patient_id.keyword": patient_id}},
                        {"term": {"doc_type.keyword": "patient"}},
                    ]
                }
            },
            "size": 1,
        }

        async with await self._get_elastic_provider(connection_id) as provider:
            resp = await provider.search_docs(
                index="master_schema",
                query_body=query_body,
            )

        hits = resp.get("hits", {}).get("hits", [])
        return hits[0]["_source"] if hits else {}

    def _fetch_policies(self, plan_id: str, cpt_code: str) -> list[dict]:
        """Fetch candidate policies from PolicyBot."""
        api_key = os.getenv("POLICYBOT_API_KEY")
        if not api_key:
            raise RuntimeError("POLICYBOT_API_KEY not configured")

        url = (
            "https://api.policybot.app/api/v1/external/policies/queryPolicies"
            f"?plan_id={plan_id}&skip=0&limit=5000"
        )

        headers = {
            "accept": "application/json",
            "content-type": "application/json",
            "Api-Key": api_key,
        }

        resp = requests.post(
            url,
            json={"hcpcs_codes": [cpt_code]},
            headers=headers,
        )
        resp.raise_for_status()
        return resp.json().get("data", [])

    def _select_policy_llm(
        self,
        *,
        patient: dict,
        plan: dict,
        policies: list[dict],
    ) -> dict:
        """Policy reasoning logic.

        Note:
        - This is intentionally isolated.
        - Swap implementation with Qwen / Haystack later
          without changing tool contract.

        """
        if not policies:
            return {
                "best_policy_id": None,
                "rationale": "No policies available",
                "confidence": 0.0,
            }

            #     """Uses an LLM to determine which policy is most applicable."""
            #     context = {
            #         "patient": patient_data,
            #         "plan": plan_data,
            #         "candidate_policies": candidate_policies.to_dict(orient='records')
            #     }

            #     prompt = f"""
            # You are a medical policy reasoning assistant.
            # Decide which policy best governs this claim based on the coverage context.
            # Context:
            # {json.dumps(context, indent=2)}
            # Return JSON with:
            # - best_policy_id
            # - rationale
            # - confidence (0–1)
            # """

            #     response = llm_client.chat.completions.create(
            #         model="gpt-4o-mini",
            #         temperature=0.2,
            #         messages=[{"role": "user", "content": prompt}]
            #     )

            #     try:
            #         content = response.choices[0].message.content
            #         return json.loads(content)
            #     except Exception:
            #         return {"best_policy_id": None, "rationale": "Parsing error",
            #  "confidence": 0.0}

        # Deterministic placeholder (safe, testable, explainable)
        return {
            "best_policy_id": policies[0].get("policy_id"),
            "rationale": "Selected first matching policy",
            "confidence": 0.5,
        }

    # ---------- MCP tool ----------

    def _register_select_policy(self) -> None:
        mcp = self.mcp

        @mcp.tool(name="select_best_policy")
        async def select_best_policy(
            *,
            elastic_connection_id: str,
            plan_id: str,
            plan_name: str,
            cpt_code: str,
            patient_id: str,
            claim_id: str,
        ) -> dict[str, Any]:
            """Select the best matching medical policy for a given claim.

            Args:
                elastic_connection_id: Elasticsearch conn ID containing policy data.
                claim_id: Unique identifier of the claim being processed.
                patient_id: Unique identifier of the patient associated with the claim.
                cpt_code: CPT code to match against policy rules.
                plan_id: Identifier of the insurance plan.
                plan_name: Human-readable name of the insurance plan.

            Returns:
                A dictionary containing the selected policy and evaluation metadata.

            """
            try:
                patient = await self._fetch_patient(
                    connection_id=elastic_connection_id,
                    patient_id=patient_id,
                )

                if not patient:
                    raise ValueError(f"No patient found for {patient_id}")

                policies = self._fetch_policies(plan_id, cpt_code)

                if not policies:
                    return self._success(
                        {
                            "plan_id": plan_id,
                            "cpt_code": cpt_code,
                            "selected_policy": None,
                            "rationale": "No candidate policies found",
                            "confidence": 0.0,
                            "candidate_count": 0,
                        }
                    )

                decision = self._select_policy_llm(
                    patient=patient,
                    plan={"plan_id": plan_id, "plan_name": plan_name},
                    policies=policies,
                )

                return self._success(
                    {
                        "plan_id": plan_id,
                        "cpt_code": cpt_code,
                        "selected_policy": decision.get("best_policy_id"),
                        "rationale": decision.get("rationale"),
                        "confidence": decision.get("confidence"),
                        "candidate_count": len(policies),
                    }
                )

            except Exception as exc:
                return self._failure(
                    {
                        "elastic_connection_id": elastic_connection_id,
                        "plan_id": plan_id,
                        "cpt_code": cpt_code,
                        "patient_id": patient_id,
                        "claim_id": claim_id,
                    },
                    exc,
                )
