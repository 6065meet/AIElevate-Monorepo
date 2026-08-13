# ruff: noqa: E501
"""Prompt definitions for the build corpus augmentation step."""

CORPUS_AUGMENT_SYSTEM = (
    "You are a healthcare data expert specializing in insurance plan "
    "identification and classification."
)


CORPUS_AUGMENT_USER = """Describe the following health insurance plan in a way that helps with search matching.

Plan Name: "{{ plan_name }}"
Payer: "{{ payer_name }}"

Return a JSON object with:
- "description": A detailed and comprehensive semantic description of the plan, including its key features, target audience, and any other relevant information. For example, 'A Medicare Advantage HMO plan designed for seniors, administered by UnitedHealthcare, offering a network of doctors and hospitals, and including prescription drug coverage.'
- "keywords": A list of 10-15 identifying keywords (synonyms, acronyms, parent companies)."""


CORPUS_AUGMENT_RESPONSE_SCHEMA: dict = {
    "type": "object",
    "properties": {
        "description": {"type": "string"},
        "keywords": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["description", "keywords"],
    "additionalProperties": False,
}
