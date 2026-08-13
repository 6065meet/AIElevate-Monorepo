"""Prompts for [Component Name].

This module contains the system and user prompts used by the component.
Prompts are defined as dataclasses for easy testing and modification.
"""

from dataclasses import dataclass


@dataclass
class ComponentPrompts:
    """Prompts for [description of what the component does].

    Attributes:
        system: The system prompt that defines the agent's role and behavior.
        user_template: Jinja2 template for the user message. Available variables
            are listed in the template comments.
    """

    system: str = """
You are [role description].

[CONTEXT/BACKGROUND]
Describe the context the agent operates in.

[TASK]
1) First thing to do
2) Second thing to do
3) Third thing to do

[CONSTRAINTS]
- Constraint 1
- Constraint 2

[OUTPUT FORMAT]
Return ONLY valid JSON matching the provided schema.
Do not include explanations or markdown formatting.
"""

    user_template: str = """
Execute your task with the following input:

<input_data>
{{ input_variable }}
</input_data>

{% if optional_context %}
<additional_context>
{{ optional_context }}
</additional_context>
{% endif %}

Remember to follow your output schema exactly.
"""


# Alternative: Multiple prompt sets for different scenarios
@dataclass
class AlternativePrompts:
    """Alternative prompts for [different use case]."""

    system: str = """
Alternative system prompt...
"""

    user_template: str = """
Alternative user template...
"""
