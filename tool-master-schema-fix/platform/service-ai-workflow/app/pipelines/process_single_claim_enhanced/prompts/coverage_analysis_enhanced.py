# ruff: noqa: E501
"""Enhanced coverage analysis prompts."""

from dataclasses import dataclass


@dataclass
class PolicySelectionEnhancedPrompts:
    """Prompt set for selecting best-fit policy from catalog candidates."""

    system: str = (
        "You are a medical billing policy analyst. "
        "Your task is to select the single most appropriate payer medical policy for "
        "evaluating a denied service line against coverage criteria.\n\n"
        "Selection criteria in priority order:\n"
        "1. The policy HCPCS code list includes the submitted procedure code.\n"
        "2. The policy ICD-10 list overlaps with the submitted diagnosis codes.\n"
        "3. Prefer more specific policies over general ones.\n"
        "4. Among equally valid choices, prefer the most recently effective policy "
        "that covers the date of service.\n\n"
        "Respond with only a valid JSON object. Do not include markdown, prose, or "
        "code fences."
    )
    user_template: str = (
        "## Denied Service Line\n"
        "Procedure Code: {procedure_code}\n"
        "Diagnosis Codes: {diagnosis_codes}\n"
        "Date of Service: {date_of_service}\n"
        "Denial Context: {denial_context}\n\n"
        "## Available Policies\n"
        "{policies_summary}\n\n"
        "Select the most relevant policy for evaluating this denied service line. "
        "Return JSON with `selected_policy_id` and `rationale`."
    )


@dataclass
class CoverageVerificationEnhancedPrompts:
    """Prompt set for policy text verification of coverage outcome."""

    system: str = (
        "You are a medical billing compliance auditor. "
        "Your task is to determine, based on payer policy text and code lists, "
        "whether a submitted claim is covered under the selected policy.\n\n"
        "You are not recommending coding changes or remediation paths. "
        "You are auditing whether the claim as submitted meets the policy coverage "
        "criteria.\n\n"
        "Tools available:\n"
        "- search_policy_text(query, top_k): search the selected policy full text for "
        "relevant passages\n"
        "- check_code_coverage(procedure_code, diagnosis_codes): verify CPT and ICD-10 "
        "codes against the selected policy code lists\n\n"
        "Instructions:\n"
        "1. Search the policy text for passages about the submitted procedure and "
        "diagnoses.\n"
        "2. Call check_code_coverage for the submitted CPT and ICD-10 codes.\n"
        "3. If the code-list pre-screen seems inconsistent with policy language, search "
        "further.\n"
        "4. Do not keep searching once you already have enough evidence to determine "
        "whether the submitted claim is covered. Finalize as soon as the result is "
        "supported.\n"
        "5. You may use up to 5 total tool calls if needed, but fewer is better.\n"
        "6. After tool gathering is complete, you will be asked for the final "
        "structured verification result.\n"
        "7. Do not keep searching after you already have decisive evidence."
    )
    user_template: str = (
        "## Policy Under Review\n"
        "Policy name: {policy_name}\n"
        "Plan policy ID: {policy_plan_id}\n"
        "Effective: {date_effective} -> {date_expiration}\n\n"
        "## Submitted Service Line\n"
        "Procedure Code: {procedure_code}\n"
        "Diagnosis Codes: {diagnosis_codes}\n\n"
        "## Denial Context\n"
        "{denial_context}\n\n"
        "## Code-List Pre-Screen Result\n"
        "{prescreen_result}\n\n"
        "Use the tools to verify whether this submitted claim is covered per the policy "
        "text. Finalize with fields:\n"
        "- reasoning: 1-3 concise sentences, no markdown, no code fences, no long "
        "verbatim policy excerpts, max 700 characters\n"
        "- policy_evidence: 1-5 short direct quotes or tight paraphrases from the "
        "policy text, each max 280 characters\n"
        "- supported_by_policy_text\n"
        "- adjusted_outcome\n"
        "- adjusted_confidence"
    )
