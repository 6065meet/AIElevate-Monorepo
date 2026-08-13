"""Gateway exports for the CMS coverage collection pipeline."""

from .index_corpus import CMSCoverageCorpusReader, CMSCoverageCorpusWriter

__all__ = ["CMSCoverageCorpusReader", "CMSCoverageCorpusWriter"]
