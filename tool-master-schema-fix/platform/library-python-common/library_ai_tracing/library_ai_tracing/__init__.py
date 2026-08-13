"""
Minimal FastAPI OpenTelemetry Tracing Library

Simple OpenTelemetry setup for FastAPI applications.
"""

from .setup import setup_tracing
from .setup import teardown_tracing

__version__ = "0.1.0"
__all__ = ["setup_tracing", "teardown_tracing"]
