"""Haystack component for [description].

This component [brief description of what it does].

Example usage:
    ```python
    component = ComponentName()
    result = component.run(input_param="value")
    output = result["output_name"]
    ```
"""

from typing import Any

from haystack import component
from jinja2 import Template

from models import OutputModel
from prompts import ComponentPrompts


@component
class ComponentName:
    """[Brief description of the component].

    This component [longer description explaining purpose and behavior].

    Attributes:
        attribute_name: Description of the attribute.
    """

    def __init__(
        self,
        # Add constructor parameters here
        # Example: llm_client: LLMClient | None = None
    ) -> None:
        """Initialize the component.

        Args:
            param_name: Description of parameter.
        """
        self.prompts = ComponentPrompts()
        self._user_template = Template(self.prompts.user_template)
        # Initialize other attributes...

    @component.output_types(output_name=OutputModel)
    def run(
        self,
        input_param: str,
        optional_param: dict[str, Any] | None = None,
    ) -> dict[str, OutputModel]:
        """Execute the component logic.

        Args:
            input_param: Description of required input.
            optional_param: Description of optional input.

        Returns:
            Dictionary with 'output_name' key containing the OutputModel result.

        Raises:
            RuntimeError: If [describe error conditions].
        """
        # Implementation goes here
        #
        # 1. Prepare input (e.g., render template)
        # 2. Call external service or process data
        # 3. Validate and return result

        result = OutputModel(
            field_name="value",
            confidence=0.9,
            reasoning=None
        )
        return {"output_name": result}

    @component.output_types(output_name=OutputModel)
    async def run_async(
        self,
        input_param: str,
        optional_param: dict[str, Any] | None = None,
    ) -> dict[str, OutputModel]:
        """Async version of run.

        For true async behavior, implement async calls to external services.
        Otherwise, delegates to synchronous implementation.

        Args:
            input_param: Description of required input.
            optional_param: Description of optional input.

        Returns:
            Dictionary with 'output_name' key containing the OutputModel result.
        """
        # Option 1: Delegate to sync (if no async benefit)
        return self.run(input_param=input_param, optional_param=optional_param)

        # Option 2: Implement true async
        # async with httpx.AsyncClient() as client:
        #     response = await client.post(...)
        #     ...
