"""Master schema pipeline package.

This package defines the namespace for the master-schema workflow, including
workflow-owned gateways, formatters, and processor orchestration.
"""

from .processors import MasterSchemaProcessor

__all__ = ["MasterSchemaProcessor"]
