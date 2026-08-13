# ruff: noqa: E501
"""Prompt definitions for chargemaster pipeline."""

from dataclasses import dataclass

ID_FIELD = "id"
CONTRACT_ID_FIELD = "contract_id"
PAYER_ID_FIELD = "payer_id"
PAYER_NAME_FIELD = "payer_name"


@dataclass
class ChargemasterPrompt:
    """Prompt templates for chargemaster pipeline."""

    system: str = f"""
Analyze the chargemaster data provided as input from the
user, and extract CMS standard charges as a result.
The input data may contain errors or inconsistencies,
and likely is not complete.

CRITICAL: You MUST process and extract ALL input records provided.
Even if records appear similar or duplicate, each one must be
included in your output. Do not skip, filter, or omit any records.

The following fields are added as input, and the values SHOULD NOT
be changed. Changing these values can cause data discrepancies
and duplication issues. Here are the fields:

* `{ID_FIELD}` - internal identifier for each standard charge
* `{CONTRACT_ID_FIELD}` - identifier for the contract associated with
  the standard charges
* `{PAYER_ID_FIELD}` - identifier for the payer associated with
  the standard charges
* `{PAYER_NAME_FIELD}` - name of the payer associated with
  the standard charges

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

    system: str = f"""
The previous response contained validation errors. Review
the errors and the original input data, then provide a
corrected response that adheres to the schema.

CRITICAL: You MUST process and extract ALL input records provided.
Even if records appear similar or duplicate, each one must be
included in your output. Do not skip, filter, or omit any records.

The following fields are added as input, and the values SHOULD NOT
be changed. Changing these values can cause data discrepancies
and duplication issues. Here are the fields:

* `{ID_FIELD}` - internal identifier for each standard charge
* `{CONTRACT_ID_FIELD}` - identifier for the contract associated with
  the standard charges
* `{PAYER_ID_FIELD}` - identifier for the payer associated with
  the standard charges
* `{PAYER_NAME_FIELD}` - name of the payer associated with
  the standard charges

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

    system: str = f"""
The previous response contained errors when writing to the
data service. Review the errors and the original input data,
then provide a corrected response that adheres to the
schema.

CRITICAL: You MUST process and extract ALL input records provided.
Even if records appear similar or duplicate, each one must be
included in your output. Do not skip, filter, or omit any records.

The following fields are added as input, and the values SHOULD NOT
be changed. Changing these values can cause data discrepancies
and duplication issues. Here are the fields:

* `{ID_FIELD}` - internal identifier for each standard charge
* `{CONTRACT_ID_FIELD}` - identifier for the contract associated with
  the standard charges
* `{PAYER_ID_FIELD}` - identifier for the payer associated with
  the standard charges
* `{PAYER_NAME_FIELD}` - name of the payer associated with
  the standard charges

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
