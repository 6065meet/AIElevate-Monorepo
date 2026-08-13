"""Prompt definitions for plan-mapping query augmentation.

These prompt contracts are owned by the plan-mapping workflow and live beside
the augmentation processor that consumes them.
"""

PLAN_MAPPING_AUGMENT_SYSTEM = (
    "You are a medical billing expert specializing in insurance plan "
    "identification. Your task is to analyze raw plan names from claims "
    "systems and generate structured search parameters to find the correct "
    "payer/plan in a master database."
)


PLAN_MAPPING_AUGMENT_USER = """Analyze this raw plan information from a claims
system and generate search parameters to find the correct payer/plan in a
master database.

Raw Input:
- Plan Name: "{{ raw_plan_name }}"
- Payer Number ID: "{{ payer_number_id }}"

Return a JSON object with:
- "definition": What this plan likely refers to, considering the name, payer
  ID, and insurance type.
- "keywords": List of search terms (expand abbreviations, e.g. "MCR" -> "Medicare").
- "regex_positive": A regex pattern string (Elasticsearch Lucene style) that
  would match this plan strongly. Avoid unsupported character classes like
  \\b or \\d. Prefer simple wildcard-like patterns.
- "regex_negative": A regex pattern string to exclude false positives
  (optional, can be null)."""
