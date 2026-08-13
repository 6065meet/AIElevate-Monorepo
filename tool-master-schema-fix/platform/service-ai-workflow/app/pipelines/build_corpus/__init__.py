"""Build-corpus pipeline package.

This package owns the plan-corpus construction workflow and re-exports the
existing pipeline and factory surface from its package-local implementation.
"""

from .pipeline import BuildCorpusPipeline, _build_corpus_factory

__all__ = [
    "BuildCorpusPipeline",
    "_build_corpus_factory",
]
