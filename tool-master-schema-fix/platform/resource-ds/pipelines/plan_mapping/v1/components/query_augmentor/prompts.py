AUGMENT_QUERY_PROMPT = """You are a medical billing expert. Analyze this raw plan information from a claims system and generate search parameters to find the correct payer/plan in a master database.

Raw Input:
- Plan Name: "{raw_plan_name}"
- Payer Number ID: "{payer_number_id}"
- Insurance Type Code: "{insurance_type_code}"

Return a JSON object with:
- "definition": What this plan likely refers to, considering the name, payer ID, and insurance type.
- "keywords": List of search terms (expand abbreviations, e.g. "MCR" -> "Medicare").
- "regex_positive": A regex pattern string (Elasticsearch Lucene style) that would match this plan strongly. Avoid unsupported character classes like \\b or \\d. Prefer simple wildcard-like patterns.
- "regex_negative": A regex pattern string to exclude false positives (optional, can be null).
"""
