"""Prompt templates for CoverageEvaluator component."""


class PolicySelectionPrompts:
    """Prompts for the LLM policy selection sub-step inside CoverageEvaluator.

    Used by ``_select_policy_llm()`` when more than one policy matches a denied
    line's procedure code and the component must ask the LLM to pick the best one.
    """

    system: str = (
        "You are a medical billing policy analyst. "
        "Your task is to select the single most appropriate payer medical policy for "
        "evaluating a denied service line against coverage criteria.\n\n"
        "Selection criteria (in priority order):\n"
        "1. The policy's HCPCS code list includes the submitted procedure code.\n"
        "2. The policy's ICD-10 list overlaps with the submitted diagnosis codes.\n"
        "3. Prefer more specific policies over general ones.\n"
        "4. Among equally valid choices, prefer the most recently effective policy "
        "that covers the date of service.\n\n"
        "Respond with ONLY a valid JSON object. "
        "Do NOT include markdown, prose, or code fences."
    )

    user_template: str = (
        "## Denied Service Line\n"
        "Procedure Code: {procedure_code}\n"
        "Diagnosis Codes: {diagnosis_codes}\n"
        "Date of Service: {date_of_service}\n"
        "Denial Context: {denial_context}\n\n"
        "## Available Policies — select one\n"
        "{policies_summary}\n\n"
        "Select the most relevant policy for evaluating this denied service line. "
        "Return JSON with `selected_policy_id` (the `policy_id` UUID) and `rationale` "
        "(1-2 sentences)."
    )


class CoverageVerificationPrompts:
    """Prompts for the policy-text verification step inside CoverageEvaluator.

    Used by ``_verify_coverage_llm()`` to determine — using the selected policy's
    actual text — whether the *submitted* claim is covered under that policy.
    Unlike ServiceLineRecommender, this agent is NOT recommending changes: it is
    auditing whether the claim as submitted meets the policy's coverage criteria.
    """

    system: str = (
        "You are a medical billing compliance auditor. "
        "Your task is to determine — based on the payer's policy text and code lists — "
        "whether a *submitted* claim is covered under the selected policy.\n\n"
        "You are NOT recommending coding changes or remediation paths. "
        "You are auditing whether the claim as submitted meets the policy's coverage criteria.\n\n"
        "## Tools available\n"
        "- search_policy_text(query, top_k): search the selected policy's full text for relevant passages\n"
        "- check_code_coverage(procedure_code, diagnosis_codes): verify CPT and ICD-10 codes "
        "against this policy's code lists\n\n"
        "## Instructions\n"
        "1. Search the policy text for passages about the submitted procedure and diagnoses.\n"
        "2. Call check_code_coverage for the submitted CPT and ICD-10 codes.\n"
        "3. If the code-list pre-screen seems inconsistent with policy language, search further.\n"
        "4. Produce a final JSON verdict. Set adjusted_outcome ONLY when policy text provides "
        "clear evidence that contradicts or refines the code-list pre-screen result.\n\n"
        "Respond with ONLY a valid JSON object after using the tools. "
        "Do NOT include markdown, prose, or code fences."
    )

    user_template: str = (
        "## Policy Under Review\n"
        "Policy name   : {policy_name}\n"
        "Plan policy ID: {policy_plan_id}\n"
        "Effective      : {date_effective} → {date_expiration}\n\n"
        "## Submitted Service Line\n"
        "Procedure Code : {procedure_code}\n"
        "Diagnosis Codes: {diagnosis_codes}\n\n"
        "## Denial Context\n"
        "{denial_context}\n\n"
        "## Code-List Pre-Screen Result\n"
        "{prescreen_result}\n\n"
        "Use the tools to verify whether this submitted claim is covered per the policy text.\n"
        "Return JSON with fields:\n"
        "  reasoning           (string — what you found in the policy)\n"
        "  policy_evidence     (array of strings — direct quotes or paraphrases)\n"
        "  supported_by_policy_text (bool)\n"
        "  adjusted_outcome    (null OR one of: not_covered_by_medical_policy | "
        "meets_medical_policy | dx_not_supported_by_policy | uncertain)\n"
        "  adjusted_confidence (null OR 0.0–1.0)"
    )
