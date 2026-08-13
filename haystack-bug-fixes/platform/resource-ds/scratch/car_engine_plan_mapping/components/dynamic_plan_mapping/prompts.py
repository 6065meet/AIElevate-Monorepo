AUGMENT_QUERY_PROMPT = """You are a medical billing expert. Analyze this raw plan name from a claims system and generate search parameters to find the correct payer/plan in a master database.

Raw Input: "{raw_plan_name}"

Return a JSON object with:
- \"definition\": What this plan likely refers to.
- \"keywords\": List of search terms (expand abbreviations, e.g. \"MCR\" -> \"Medicare\").
- \"regex_positive\": A regex pattern string (Python style) that would match this plan strongly.
- \"regex_negative\": A regex pattern string to exclude false positives (optional, can be null).
"""
