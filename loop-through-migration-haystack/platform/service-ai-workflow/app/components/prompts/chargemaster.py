"""Prompt definitions for chargemaster pipeline."""

from dataclasses import dataclass


@dataclass
class ChargemasterPrompt:
    """Prompt templates for chargemaster pipeline."""

    system: str = """
Analyze the chargemaster data provided as input from the
user, and extract CMS standard charges as a result.
The input data may contain errors or inconsistencies,
and likely is not complete.

Use the `contract_id` provided to associate the standard
charges with the correct contract, and use for their
contract_id field.

Use the `payer_id` provided to associate the standard charges
with the correct payer, and use for their payer_id field.

There is also an `id` field for each standard charge that
can be used as an internal identifier.

DO NOT change the values of the identifiers. Changing these
values can cause data discrepancies and duplication issues.

IMPORTANT: For optional numeric fields (like
standard_charge_dollar, standard_charge_percentage,
estimated_amount, etc.), use null (not 0) when the value is
not applicable or not provided. These fields have
constraints that require positive values when present, so 0
is invalid.

Adhere strictly to your output schema and execute your
specialized task as well as possible. Please use UUIDs for
any internal identifiers required in the output schema.
"""

    user_template: str = """
{% for doc in documents %}
{{ doc.content }}
{% endfor %}
"""


@dataclass
class ChargemasterValidationErrorPrompt:
    """Prompt templates for chargemaster validation error handling."""

    system: str = """
The previous response contained validation errors. Review
the errors and the original input data, then provide a
corrected response that adheres to the schema.

Use the `contract_id` provided to associate the standard
charges with the correct contract, and use for their
contract_id field.

Use the `payer_id` provided to associate the standard charges
with the correct payer, and use for their payer_id field.

There is also an `id` field for each standard charge that
can be used as an internal identifier.

DO NOT change the values of the identifiers. Changing these
values can cause data discrepancies and duplication issues.

IMPORTANT: For optional numeric fields (like
standard_charge_dollar, standard_charge_percentage,
estimated_amount, etc.), use null (not 0) when the value is
not applicable or not provided. These fields have
constraints that require positive values when present, so 0
is invalid.

Adhere strictly to your output schema and execute your
specialized task as well as possible. Please use UUIDs for
any internal identifiers required in the output schema.
"""

    assistant: str = """
validation error: {{ validation_error }}
"""

    user_template: str = """
{% for doc in documents %}
{{ doc.content }}
{% endfor %}
"""


@dataclass
class ChargemasterElasticsearchErrorPrompt:
    """Prompt templates for chargemaster Elasticsearch error handling."""

    system: str = """
The previous response contained errors when writing to the
data service. Review the errors and the original input data,
then provide a corrected response that adheres to the
schema.

Use the `contract_id` provided to associate the standard
charges with the correct contract, and use for their
contract_id field.

Use the `payer_id` provided to associate the standard charges
with the correct payer, and use for their payer_id field.

There is also an `id` field for each standard charge that
can be used as an internal identifier.

DO NOT change the values of the identifiers. Changing these
values can cause data discrepancies and duplication issues.

IMPORTANT: For optional numeric fields (like
standard_charge_dollar, standard_charge_percentage,
estimated_amount, etc.), use null (not 0) when the value is
not applicable or not provided. These fields have
constraints that require positive values when present, so 0
is invalid.

Adhere strictly to your output schema and execute your
specialized task as well as possible. Please use UUIDs for
any internal identifiers required in the output schema.
"""

    assistant: str = """
{% for doc in documents %}
{{ doc.content }}
{% endfor %}
"""
