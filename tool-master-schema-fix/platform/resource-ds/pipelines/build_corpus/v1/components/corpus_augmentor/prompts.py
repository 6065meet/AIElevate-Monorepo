class CorpusAugmentorPrompts:
    """
    Prompts for the CorpusAugmentor component.
    """

    user_template = """You are a healthcare data expert. Describe the following health insurance plan in a way that helps with search matching. 

Plan Name: "{{ plan_name }}"
Payer: "{{ payer_name }}"

Return a JSON object with:
- "description": A detailed and comprehensive semantic description of the plan, including its key features, target audience, and any other relevant information. For example, 'A Medicare Advantage HMO plan designed for seniors, administered by UnitedHealthcare, offering a network of doctors and hospitals, and including prescription drug coverage.'
- "keywords": A list of 10-15 identifying keywords (synonyms, acronyms, parent companies).
- "category": One of ["MEDICARE", "MEDICAID", "COMMERCIAL", "EXCHANGE", "TRICARE", "WORKCOMP", "OTHER"]
"""

    response_schema = {
        "type": "object",
        "properties": {
            "description": {"type": "string"},
            "keywords": {"type": "array", "items": {"type": "string"}},
            "category": {"type": "string"},
        },
        "required": ["description", "keywords", "category"],
    }
