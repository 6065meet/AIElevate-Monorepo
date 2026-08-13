"""Policy selection tools: patient context + policy filtering + LLM reasoning."""

import contextlib
import ctypes
import ctypes.util
import gc
import json
import logging
import platform
from typing import Any

from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_data_client.data_service_client import DataServiceClient

from app.core.config import settings
from app.services.llm_service import llm_service_client
from app.services.policy_service import policybot_client

from .base import BaseLocalToolSet, JsonToolMixin

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Native memory release
# ---------------------------------------------------------------------------
# Calling gc.collect() + malloc_trim(0) between calls
# releases pages back to the OS so that
# RSS doesn't climb monotonically over a long agent session.

_libc = None
if platform.system() == "Linux":
    _libc_name = ctypes.util.find_library("c")
    if _libc_name:
        with contextlib.suppress(OSError):
            _libc = ctypes.CDLL(_libc_name, use_errno=True)


def _release_native_memory() -> None:
    """Run a full GC cycle and return freed pages to the OS (Linux only)."""
    gc.collect()
    if _libc is not None:
        with contextlib.suppress(Exception):
            _libc.malloc_trim(0)


class PolicySelectionTools(BaseLocalToolSet, JsonToolMixin):
    """Tools for selecting the best medical policy for a claim."""

    def __init__(self, mcp):
        """Initialize policy tools and required service clients."""
        super().__init__(mcp)
        self.connection_service = ConnectionsServiceClient()
        self.data_service = DataServiceClient()

    # ---------- registration ----------

    def register(self) -> None:
        """Register all MCP tools exposed by this class."""
        self._register_select_policy()
        self._register_query_policies()
        self._register_query_plans()
        self._register_query_policy_text()

    # ---------- internal helpers ----------

    async def _fetch_patient_by_encounter(
        self,
        *,
        connection_id: str,
        encounter_id: str,
    ) -> dict:
        """Fetch claim document using encounter_id and extract patient info."""
        query_body = {
            "query": {
                "bool": {
                    "must": [
                        {"term": {"encounter_id.keyword": encounter_id}},
                    ]
                }
            },
            "size": 1,
            "_source": ["claim.patient", "clinical", "claim.serviceLines"],
        }

        try:
            resp = await self.data_service.search_docs(
                index="master_schema",
                query_body=query_body,
            )

            hits = resp.get("hits", {}).get("hits", [])
            if not hits:
                logger.warning(f"No document found for encounter_id: {encounter_id}")
                raise ValueError(
                    f"No patient/encounter found for encounter_id {encounter_id}"
                )

            doc = hits[0]["_source"]
            patient_info = doc.get("claim", {}).get("patient", {})

            if "clinical" in doc:
                patient_info["clinical"] = doc["clinical"]

            # Add procedure information from serviceLines
            if "claim" in doc and "serviceLines" in doc["claim"]:
                for service_line in doc["claim"]["serviceLines"]:
                    if "submission" in service_line:
                        submission = service_line["submission"]
                        if "procedureCode" in submission:
                            patient_info["procedure_info"] = {
                                "code": submission.get("procedureCode"),
                                "description": submission.get(
                                    "procedureDescription", ""
                                ),
                                "service_date": submission.get("serviceDate", ""),
                            }
                            break

            patient_info["encounter_id"] = encounter_id
            log_msg = (
                f"Retrieved patient info for encounter {encounter_id}: "
                f"{patient_info.get('id', 'N/A')}"
            )
            logger.debug(log_msg)
            return patient_info

        except Exception as e:
            log_msg = f"Error fetching patient by encounter {encounter_id}: {str(e)}"
            logger.error(log_msg)
            raise

    async def _fetch_policies(
        self,
        plan_id: str,
        cpt_code: str,
        limit: int | None = None,
    ) -> list[dict]:
        """Fetch candidate policies from PolicyBot."""
        try:
            if limit is None:
                policies = await policybot_client.query_policies(plan_id, cpt_code)
            else:
                policies = await policybot_client.query_policies(
                    plan_id, cpt_code, limit=limit
                )
            return policies
        except Exception as e:
            logger.error(f"Failed to fetch policies from PolicyBot: {str(e)}")
            raise

    async def _fetch_plans(
        self,
        *,
        limit: int | None = None,
        plan_name: str | None = None,
    ) -> list[dict]:
        """Fetch plans from PolicyBot."""
        try:
            if limit is None:
                plans = await policybot_client.query_plans(plan_name=plan_name)
            else:
                plans = await policybot_client.query_plans(
                    limit=limit, plan_name=plan_name
                )
            return plans
        except Exception as e:
            logger.error(f"Failed to fetch plans from PolicyBot: {str(e)}")
            raise

    def _preprocess_policies_for_llm(
        self, policies: list[dict], cpt_code: str
    ) -> tuple[str, list[dict]]:
        """Intelligently preprocess policies to stay within token limits."""
        if not policies:
            return "No policies available.", []

        # Score and sort policies by relevance
        scored_policies = []
        for policy in policies:
            relevance_score = 0

            # Check CPT code coverage (highest priority)
            hcpcs_codes = policy.get("hcpcs_codes", [])
            if hcpcs_codes and cpt_code in hcpcs_codes:
                relevance_score += 20  # Higher weight for direct coverage

            # Check for age/gender restrictions
            # (policies with fewer restrictions are better)
            age_restrictions = policy.get("age_restrictions")
            gender_restrictions = policy.get("gender_restrictions")
            if not age_restrictions and not gender_restrictions:
                relevance_score += 5

            # Prioritize policies without prior auth requirement
            if not policy.get("prior_auth_required", False):
                relevance_score += 3

            scored_policies.append(
                {"policy": policy, "relevance_score": relevance_score}
            )

        # Sort by relevance score
        scored_policies.sort(key=lambda x: x["relevance_score"], reverse=True)

        # Take top relevant policies (adjust based on token limits)
        top_policies = scored_policies[:15]

        # Create summary table for LLM
        summary_table = []
        for idx, item in enumerate(top_policies, 1):
            policy = item["policy"]
            hcpcs_codes = policy.get("hcpcs_codes", [])
            covers_cpt = cpt_code in hcpcs_codes if hcpcs_codes else False

            summary_table.append(
                {
                    "id": idx,
                    "policy_id": (
                        policy.get("policy_id") or policy.get("id") or f"policy_{idx}"
                    ),
                    "name": (
                        policy.get("policy_name")
                        or policy.get("name", "Unnamed Policy")
                    ),
                    "covers_cpt": covers_cpt,
                    "coverage_type": policy.get("coverage_type", "Unknown"),
                    "prior_auth": policy.get("prior_auth_required", False),
                    "restrictions": self._get_restrictions_summary(policy),
                    "relevance_score": item["relevance_score"],
                }
            )

        # Extract full details for top policies
        detailed_policies = []
        for item in top_policies[:5]:  # Increased to top 5 for better context
            policy = item["policy"]
            hcpcs_codes = policy.get("hcpcs_codes", [])

            detailed_policy = {
                "policy_id": policy.get("policy_id") or policy.get("id"),
                "policy_name": policy.get("policy_name") or policy.get("name", ""),
                "description": (policy.get("description") or "")[:300],
                "coverage_type": policy.get("coverage_type"),
                "hcpcs_codes": hcpcs_codes[:3],  # Limit codes shown
                "age_restrictions": policy.get("age_restrictions"),
                "gender_restrictions": policy.get("gender_restrictions"),
                "diagnosis_requirements": (
                    policy.get("diagnosis_requirements", [])[:2]
                ),
                "prior_auth_required": policy.get("prior_auth_required"),
                "effective_date": policy.get("effective_date"),
                "termination_date": policy.get("termination_date"),
                "covers_requested_cpt": (
                    cpt_code in hcpcs_codes if hcpcs_codes else False
                ),
                "relevance_score": item["relevance_score"],
            }
            # Remove None/empty values
            detailed_policy = {
                k: v for k, v in detailed_policy.items() if v not in (None, "", [], {})
            }
            detailed_policies.append(detailed_policy)

        # Create summary text - CLEAN VERSION WITHOUT EMOJIS
        summary_text = (
            f"Found {len(policies)} total policies. "
            f"Top {len(summary_table)} most relevant:\n\n"
        )

        for item in summary_table:
            restrictions = f" ({item['restrictions']})" if item["restrictions"] else ""
            cpt_status = "COVERS CPT" if item["covers_cpt"] else "Does not cover CPT"
            prior_auth = (
                "Prior Auth Required" if item["prior_auth"] else "No Prior Auth"
            )

            summary_text += (
                f"{item['id']}. {item['name']} - "
                f"{item['coverage_type']}{restrictions}\n"
            )
            summary_text += (
                f"   CPT Coverage: {cpt_status} | " f"Prior Auth: {prior_auth}\n"
            )
            summary_text += (
                f"   Policy ID: {item['policy_id']} | "
                f"Relevance Score: {item['relevance_score']}\n\n"
            )

        return summary_text, detailed_policies

    def _get_restrictions_summary(self, policy: dict) -> str:
        """Create a concise summary of policy restrictions."""
        restrictions = []

        if policy.get("age_restrictions"):
            restrictions.append(f"Age: {policy['age_restrictions']}")

        if policy.get("gender_restrictions"):
            restrictions.append(f"Gender: {policy['gender_restrictions']}")

        if policy.get("diagnosis_requirements"):
            restrictions.append("Diagnosis required")

        if policy.get("prior_auth_required"):
            restrictions.append("Prior Auth")

        return ", ".join(restrictions) if restrictions else "None"

    async def _select_policy_llm(
        self,
        *,
        patient: dict,
        plan: dict,
        policies: list[dict],
        cpt_code: str,
    ) -> dict:
        """Policy reasoning logic using Azure Foundry LLM."""
        if not policies:
            return {
                "best_policy_id": None,
                "rationale": "No policies available for selection",
                "confidence": 0.0,
                "llm_used": False,
                "llm_status": "not_applicable",
            }

        # Prepare patient info
        patient_info = {
            "name": (
                f"{patient.get('firstName', '')} {patient.get('lastName', '')}"
            ).strip(),
            "date_of_birth": patient.get("dateOfBirth", "N/A"),
            "gender": patient.get("sex", "N/A"),
            "age": (
                self._calculate_age(patient.get("dateOfBirth"))
                if patient.get("dateOfBirth")
                else "N/A"
            ),
        }

        # Get procedure description
        procedure_info = patient.get("procedure_info", {})
        if procedure_info and procedure_info.get("code") == cpt_code:
            procedure_text = (
                f"{cpt_code} - "
                f"{procedure_info.get('description', 'Unknown procedure')}"
            )
        else:
            procedure_text = f"CPT Code: {cpt_code}"

        # Preprocess policies
        summary_text, detailed_policies = self._preprocess_policies_for_llm(
            policies, cpt_code
        )

        # Build prompt in parts to avoid line length issues
        prompt_parts = [
            "You are a medical policy expert. Analyze and select the best "
            "policy for this claim.",
            "",
            "PATIENT INFORMATION:",
            f"- Name: {patient_info['name']}",
            f"- Gender: {patient_info['gender']}",
            f"- Date of Birth: {patient_info['date_of_birth']}",
            f"- Age: {patient_info['age']}",
            "",
            "PROCEDURE:",
            f"{procedure_text}",
            "",
            "INSURANCE PLAN:",
            f"{plan.get('plan_name')} (Plan ID: {plan.get('plan_id')})",
            "",
            "AVAILABLE POLICIES:",
            f"{summary_text}",
            "",
            f"DETAILED POLICY INFORMATION (Top "
            f"{len(detailed_policies)} most relevant):",
            f"{json.dumps(detailed_policies, indent=2)}",
            "",
            "ANALYSIS INSTRUCTIONS:",
            f"1. First identify policies that explicitly cover CPT code {cpt_code} "
            "(covers_requested_cpt: true)",
            "2. For policies covering the CPT code, check if patient meets all "
            "restrictions (age, gender, diagnosis)",
            "3. If multiple policies cover the CPT code, select the one with:",
            "   - Fewest restrictions",
            "   - No prior auth requirement (if possible)",
            "   - Most recent effective date",
            "   - Broadest coverage type",
            "4. If no policies explicitly cover the CPT code, consider general "
            "policies that might apply",
            "5. Base your confidence score on:",
            "   - 0.9-1.0: Policy explicitly covers CPT with no restrictions",
            "   - 0.7-0.9: Policy covers CPT but has minor restrictions",
            "   - 0.5-0.7: General policy that likely applies",
            "   - 0.3-0.5: Policy with significant restrictions or uncertainty",
            "   - 0.0-0.3: Best guess when no good match exists",
            "",
            "DECISION CRITERIA (in order of priority):",
            "1. Explicit CPT code coverage",
            "2. Patient meets all restrictions",
            "3. No prior auth requirement",
            "4. Fewest restrictions",
            "5. Most recent effective date",
            "6. Broadest coverage",
            "",
            "OUTPUT FORMAT:",
            "Return ONLY valid JSON with this structure:",
            "{",
            '  "best_policy_id": "actual-policy-id-string-or-null",',
            '  "rationale": "Clear explanation including: 1) CPT coverage status, '
            '2) restriction analysis, 3) comparison to other policies",',
            '  "confidence": 0-1  // Your calculated confidence based on '
            "analysis criteria",
            "}",
            "",
            "IMPORTANT:",
            "- Use actual policy_id values from the summary table",
            '- If no suitable policy, set "best_policy_id" to null',
            "- Confidence must be between 0.0 and 1.0, based on your analysis",
            "- Be decisive but realistic about confidence",
        ]

        prompt = "\n".join(prompt_parts)

        try:
            logger.info("Calling LLM for policy selection...")

            response = await llm_service_client.chat_completion(
                messages=[{"role": "user", "content": prompt}],
                model=settings.GPT_MODEL_NAME,
                temperature=settings.GPT_TEMPERATURE,
                max_tokens=settings.GPT_MAX_TOKENS,
            )

            if not response.get("success", True):
                error_msg = response.get("error", "Unknown error")
                logger.error("LLM service failed during policy selection")
                raise ValueError(f"LLM service error: {error_msg}")

            content = response["content"]

            # Extract and parse JSON
            result = self._parse_llm_response(content)

            if result:
                # Validate confidence is within bounds
                confidence = float(result.get("confidence", 0.5))
                confidence = max(0.0, min(1.0, confidence))

                return {
                    "best_policy_id": result.get("best_policy_id"),
                    "rationale": result.get("rationale", "No rationale provided"),
                    "confidence": round(confidence, 2),  # Round to 2 decimal places
                    "llm_used": True,
                    "llm_failed": False,
                    "model_used": response.get("model", settings.GPT_MODEL_NAME),
                }
            else:
                logger.error("Failed to parse valid JSON from LLM response")
                raise ValueError("Invalid JSON response from LLM")

        except Exception as e:
            logger.error(f"Error in LLM policy selection: {str(e)}")
            raise

    def _calculate_age(self, date_of_birth: str) -> str:
        """Calculate age from date of birth string."""
        try:
            from datetime import datetime

            dob = datetime.strptime(date_of_birth, "%Y-%m-%d")
            today = datetime.now()
            age = (
                today.year
                - dob.year
                - ((today.month, today.day) < (dob.month, dob.day))
            )
            return str(age)
        except Exception:
            return "Unknown"

    def _parse_llm_response(self, content: str) -> dict:
        """Parse JSON from LLM response with robust error handling."""
        content = content.strip()

        # Try to extract JSON from markdown code blocks
        if "```json" in content:
            content = content.split("```json")[1].split("```")[0].strip()
        elif "```" in content:
            content = content.split("```")[1].split("```")[0].strip()

        # Find JSON object boundaries
        start = content.find("{")
        end = content.rfind("}") + 1

        if start == -1 or end <= start:
            logger.error("No JSON object found in LLM response")
            return {}

        json_str = content[start:end]

        try:
            result = json.loads(json_str)

            # Validate required fields
            if "best_policy_id" not in result:
                logger.error("LLM response missing 'best_policy_id'")
                return {}

            if "rationale" not in result:
                logger.error("LLM response missing 'rationale'")
                return {}

            if "confidence" not in result:
                logger.error("LLM response missing 'confidence'")
                return {}

            return result

        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse JSON from LLM response: {str(e)}")
            logger.debug("LLM JSON parse failed; response content redacted from logs")
            return {}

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
            encounter_id: str,
            claim_id: str,
        ) -> dict[str, Any]:
            """Select the best matching medical policy for a given claim.

            Args:
                elastic_connection_id: Elasticsearch connection ID
                plan_id: Insurance plan identifier
                plan_name: Human-readable plan name
                cpt_code: CPT/HCPCS procedure code
                encounter_id: Medical encounter identifier
                claim_id: Claim identifier

            Returns:
                Dictionary with selected policy and metadata

            """
            try:
                log_msg = (
                    f"Starting policy selection: encounter={encounter_id}, "
                    f"cpt={cpt_code}, plan={plan_id}"
                )
                logger.info(log_msg)

                # Fetch patient information
                patient = await self._fetch_patient_by_encounter(
                    connection_id=elastic_connection_id,
                    encounter_id=encounter_id,
                )

                # Fetch policies from PolicyBot
                policies = await self._fetch_policies(plan_id, cpt_code)

                if not policies:
                    logger.warning(
                        f"No policies found for plan {plan_id}, CPT {cpt_code}"
                    )
                    return {
                        "plan_id": plan_id,
                        "plan_name": plan_name,
                        "cpt_code": cpt_code,
                        "selected_policy": None,
                        "rationale": "No policies available for this plan and CPT code",
                        "confidence": 0.0,
                        "candidate_count": 0,
                        "encounter_id": encounter_id,
                        "patient_id": patient.get("id"),
                        "llm_used": False,
                        "llm_status": "not_applicable",
                    }

                log_msg = (
                    f"Found {len(policies)} policies, proceeding with LLM selection"
                )
                logger.info(log_msg)

                # Select best policy (with LLM)
                decision = await self._select_policy_llm(
                    patient=patient,
                    plan={"plan_id": plan_id, "plan_name": plan_name},
                    policies=policies,
                    cpt_code=cpt_code,
                )

                result = {
                    "plan_id": plan_id,
                    "plan_name": plan_name,
                    "cpt_code": cpt_code,
                    "selected_policy": decision.get("best_policy_id"),
                    "rationale": decision.get("rationale"),
                    "confidence": decision.get("confidence"),
                    "candidate_count": len(policies),
                    "encounter_id": encounter_id,
                    "patient_id": patient.get("id"),
                    "llm_used": decision.get("llm_used", False),
                    "llm_status": "success",
                }

                if decision.get("llm_used"):
                    result["model_used"] = decision.get(
                        "model_used", settings.GPT_MODEL_NAME
                    )

                log_msg = (
                    f"Policy selection completed: "
                    f"selected={result['selected_policy']}, "
                    f"confidence={result['confidence']}"
                )
                logger.info(log_msg)

                return result

            except Exception as exc:
                logger.error(f"Error in policy selection: {str(exc)}", exc_info=True)
                raise

    def _register_query_policies(self) -> None:
        mcp = self.mcp

        @mcp.tool(name="query_policies")
        async def query_policies(
            *,
            plan_id: str,
            cpt_code: str,
            limit: int = 5000,
        ) -> list[dict[str, Any]]:
            """Query PolicyBot for policies by plan and CPT/HCPCS code."""
            try:
                logger.info(
                    "Querying PolicyBot: plan_id=%s cpt_code=%s limit=%s",
                    plan_id,
                    cpt_code,
                    limit,
                )
                policies = await self._fetch_policies(plan_id, cpt_code, limit=limit)
                logger.info(
                    "PolicyBot query returned %s policies",
                    len(policies),
                )
                # The HTTP response and full JSON dict from PolicyBot are
                # now garbage; reclaim any freed pages before returning.
                _release_native_memory()
                return policies
            except Exception as exc:
                logger.error(
                    "Error querying PolicyBot policies: %s",
                    str(exc),
                    exc_info=True,
                )
                raise

    def _register_query_plans(self) -> None:
        mcp = self.mcp

        @mcp.tool(name="query_plans")
        async def query_plans(
            *,
            limit: int = 500,
            plan_name: str | None = None,
        ) -> list[dict[str, Any]]:
            """Query PolicyBot for plans."""
            try:
                logger.info(
                    "Querying PolicyBot plans: plan_name=%s limit=%s",
                    plan_name,
                    limit,
                )
                plans = await self._fetch_plans(limit=limit, plan_name=plan_name)
                logger.info(
                    "PolicyBot plan query returned %s plans",
                    len(plans),
                )
                _release_native_memory()
                return plans
            except Exception as exc:
                logger.error(
                    "Error querying PolicyBot plans: %s",
                    str(exc),
                    exc_info=True,
                )
                raise

    def _register_query_policy_text(self) -> None:
        mcp = self.mcp

        @mcp.tool(name="query_policy_text")
        async def query_policy_text(*, policy_id: str) -> dict[str, Any]:
            """Query PolicyBot for full policy text by policy_id."""
            try:
                logger.info("Querying policy text for policy_id=%s", policy_id)
                return await policybot_client.query_policy_text(policy_id=policy_id)
            except Exception as exc:
                logger.error(
                    "Error querying policy text: %s",
                    str(exc),
                    exc_info=True,
                )
                raise
