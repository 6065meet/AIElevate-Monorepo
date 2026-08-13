# ICD-10 Analysis Agent: Deep Dive & Pipeline Integration

## 1. Overview: What is the ICD-10 Analysis Agent?

The ICD-10 Analysis Agent is a specialized, deterministic auditor designed to validate medical diagnosis codes against official ICD-10-CM guidelines. Unlike a general-purpose LLM, this agent operates as a **logic-first engine** that retrieves facts from indexed ICD-10 corpora (Codes, Rules, and Notes) before using an LLM to summarize the findings.

### Core Capabilities:
*   **Fiscal Year (FY) Resolution**: Automatically selects the correct ICD-10 version based on the Date of Service (e.g., DOS of 2026-01-14 uses FY2026).
*   **Code Validity & Billability**: Confirms the code exists and is a "billable" terminal code, not a non-billable category header.
*   **Format & 7th Character Validation**: Detects missing 7th characters or required "X" placeholders (common in injury and poisoning codes).
*   **Excludes1/Excludes2 Logic**: Identifies "mutually exclusive" codes that should never be reported together.
*   **Sequencing & Must-Appear-First**: Ensures manifestation codes are preceded by their required underlying etiology codes.

---

## 2. Pipeline Integration: Where does it fit?

In the `claim_analysis/version_sprint5` pipeline, the ICD-10 Analyzer acts as a bridge between high-level denial analysis and final remediation recommendations.

### The Orchestration Flow:
1.  **Claim Retrieval**: Fetches the raw claim and clinical record.
2.  **Denial Analyzer**: Identifies that a claim was denied (e.g., CARC 167: "This (these) diagnosis code(s) is (are) not supported...").
3.  **ICD-10 Analyzer (New)**: Performs a deep audit of the denied diagnosis codes. It identifies *exactly why* the code was rejected (e.g., missing 7th character).
4.  **Service Line Recommender (SLR)**: Receives the audit findings. If the audit confirms a simple formatting error, the SLR recommends a `corrected_claim` path instead of a long `appeal_admin` process.

---

## 3. Walkthrough: Example Scenario

### **Input Payload**
*   **Claim ID**: `2387888`
*   **Date of Service**: `2026-01-14`
*   **Submitted ICD-10**: `S43.50A` (Sprain of right shoulder joint, initial encounter)
*   **Denial Reason**: "Invalid Diagnosis"

### **Step 1: Deterministic Audit**
The agent resolves **FY2026**. It queries the `icd10_rules_2026` index for category `S43`.
*   **Finding**: Category `S43` requires a 7th character AND requires a placeholder `X` if the code is only 5 characters long before the 7th character.
*   **Result**: `S43.50A` is only 6 characters. It is invalid.

### **Step 2: Note Retrieval**
The agent fetches the instructional note for `S43`:
> *"The appropriate 7th character is to be added to each code from category S43. ... Codes that have less than 6 characters require a placeholder 'X' to fill the empty characters..."*

### **Step 3: LLM Synthesis**
The LLM (via the `service-ai-llm` proxy) reads these facts and generates a summary:
> *"Code S43.50A is invalid for FY2026 because it is missing the required placeholder 'X'. Per ICD-10-CM guidelines for category S43, a placeholder 'X' must be used in the 6th position to allow for the 7th character 'A'. Corrected code: S43.50XA."*

---

## 4. Impact on Recommendations

The introduction of this agent fundamentally changes the "Action Path" for many denials.

| Before ICD-10 Analyzer | After ICD-10 Analyzer |
| :--- | :--- |
| **Action Path**: `appeal_admin` | **Action Path**: `corrected_claim` |
| **Reasoning**: "The payer denied the DX code. We should appeal and state the documentation supports the shoulder sprain." | **Reasoning**: "Audit identifies a formatting error (missing placeholder X). Documentation confirms initial encounter." |
| **Confidence**: Moderate (Appeals for technical errors are often rejected if the code is truly invalid). | **Confidence**: High (Corrected claims for formatting errors are processed deterministically by payers). |

### Added Context to Final Output:
The final JSON payload now includes an `icd10_analysis` block. This allows the final `appeal_arguments` or `summary` to cite **specific ICD-10 instructional notes**, making the recommendation significantly more authoritative and easier for a human coder to verify.

---

## 5. Summary of Flow Changes
1.  **Surgical Precision**: Instead of guessing why a code is "unsupported," we know if it's an Excludes1 conflict or a truncated code.
2.  **Higher "Corrected Claim" Volume**: We can confidently move away from the "appeal everything" strategy for simple coding/transcription mistakes.
3.  **Grounded Evidence**: The `policy_evidence` (from policies) is now complemented by `icd10_evidence` (from the official code set), providing a dual-layered defense for every recommendation.
