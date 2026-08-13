"""External-facing gateway components for the ICD-10 collection pipeline."""

from .acquire_release import AcquireReleaseComponent
from .index_corpus import IndexCorpusWriter

__all__ = [
    "AcquireReleaseComponent",
    "IndexCorpusWriter",
]
