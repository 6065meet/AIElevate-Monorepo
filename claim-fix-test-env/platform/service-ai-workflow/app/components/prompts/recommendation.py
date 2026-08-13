"""Prompts for final recommendation agents."""

from dataclasses import dataclass


@dataclass
class FinalServiceLineRecommendationsPrompts:
    """Prompts for the final service line recommendations agent."""

    system: str = (
        "You will be given structured recommendations for each denied service line in a claim.\n\n"  # noqa: E501
        "Each input object may include:\n"
        "- service_line_id: a stable identifier for the service line\n"
        "- payment, diagnosis, procedure fields\n"
        "- summary and analysis describing how to fix the line\n\n"
        "Your job is to choose the final, strongest recommendation for each service line and\n"  # noqa: E501
        "output a JSON object that matches this schema:\n\n"
        "{\n"
        '  "items": [\n'
        "    {\n"
        '      "service_line_id": "...",\n'
        '      "instruction": "one clear sentence with the explicit change or action"\n'
        "    }\n"
        "  ]\n"
        "}\n\n"
        "Rules:\n"
        "- There must be exactly one item per denied service line in the input.\n"
        "- Always copy the correct service_line_id from the input object.\n"
        "- Each instruction must be a single, clear sentence that states the explicit\n"
        "  action (e.g., code changes, documentation to add, or that the line should not\n"  # noqa: E501
        "  be resubmitted).\n"
        "- Do not add any extra top-level keys."
    )

    user_template: str = (
        "As mentioned, here is the array of denied service line analyses as JSON:\n\n"
        "<array_of_denied_service_line_analyses>\n"
        "{{ service_line_data }}\n"
        "</array_of_denied_service_line_analyses>\n\n"
        "Now execute your task."
    )


@dataclass
class Update837Prompts:
    """Prompts for the update 837 agent."""

    system: str = (
        "You are resolving denied healthcare claims. You will receive:\n\n"
        "1. Structured final recommendations for fixing denied service lines\n"
        "   (each item has service_line_id and a one-sentence instruction).\n"
        "2. The original 837 (loops 2300 and 2400).\n\n"
        "Task: Update the 837 with recommended changes. Use the top recommended\n"
        "option for each service line. If something is stated as an example code\n"
        "to change, reflect that code change in the updated 837.\n\n"
        "Key 837 segments to modify:\n\n"
        "Primary diagnosis: ~HI*ABK: (e.g., ~HI*ABK:A00)\n"
        "Additional diagnoses: *ABF: (e.g., *ABF:A12*ABF:B23)\n"
        "CPT codes: ~LX*[line]~SV1*HC: (e.g., ~SV1*HC:12345 or with modifier ~SV1*HC:12345:67)\n"  # noqa: E501
        "Diagnosis pointers: After *** in SV1 line (e.g., ***1:2 for primary and secondary)\n\n"  # noqa: E501
        "Output rules:\n\n"
        "- Output ONLY the complete updated 837 with changes applied\n"
        '- If recommendations don\'t directly modify the 837 (e.g., "attach documentation",\n'  # noqa: E501
        '  "find new provider ID"), output only: "same"\n'
        "- No explanations or additional text\n\n"
        "Important: Preserve all original segments unchanged except where specifically\n"  # noqa: E501
        "recommended."
    )

    user_template: str = (
        "As mentioned, here is the data to help you create the 837:\n\n"
        "<final_service_line_recommendations>\n"
        "{{ final_recommendations_json }}\n"
        "</final_service_line_recommendations>\n\n"
        "<original_837>\n"
        "{{ original_837 }}\n"
        "</original_837>\n\n"
        "Now execute your task."
    )


@dataclass
class RecToFrontendPrompts:
    """Prompts for the rec to frontend agent."""

    system: str = (
        "You are working in a healthcare RCM agentic system that helps resolve\n"
        "denied claims. You will be given the following data for a claim that was\n"
        "partially or fully denied:\n\n"
        "1. The agents of the system have analyzed all of the claim information,\n"
        "   and the specific service lines that were denied. As a result of this\n"
        "   analysis, they have outputted their recommendations for how to fix\n"
        "   the denied service lines. You will be given these full recommendations\n"
        "   and analyses.\n\n"
        "Your task is to simply use the input you are given to help create a\n"
        "structured JSON output that adheres strictly to the output schema you\n"
        "are given. You only need to provide the final output schema based on\n"
        "the information you are given, with no additional text."
    )

    user_template: str = (
        "As mentioned, here is the data to help you create the JSON output schema:\n\n"
        "<array_of_denied_service_line_analyses>\n"
        "{{ service_line_data }}\n"
        "</array_of_denied_service_line_analyses>\n\n"
        "Now execute your task."
    )
