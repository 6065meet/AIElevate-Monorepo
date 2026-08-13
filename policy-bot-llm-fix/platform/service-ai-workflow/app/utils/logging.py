"""Utility functions to support logging pipelines."""

import logging

from haystack import tracing
from haystack.components.generators.utils import print_streaming_chunk
from haystack.dataclasses import StreamingChunk
from haystack.tracing.logging_tracer import LoggingTracer


async def async_print_streaming_chunk(chunk: StreamingChunk):
    """Print streaming chunk asynchronously."""
    print_streaming_chunk(chunk)


def setup_tracing():
    """Enable Haystack tracing for pipeline debugging."""
    logging.getLogger("haystack").setLevel(logging.DEBUG)
    tracing.tracer.is_content_tracing_enabled = True  # type: ignore
    tracing.enable_tracing(
        LoggingTracer(
            tags_color_strings={  # type: ignore
                "haystack.component.input": "\x1b[1;31m",  # Red for inputs
                "haystack.component.name": "\x1b[1;34m",  # Blue for component names
            }
        )
    )
