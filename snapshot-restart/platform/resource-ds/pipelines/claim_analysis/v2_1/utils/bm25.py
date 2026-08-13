"""BM25 lexical search retriever for policy text.

This module implements BM25 retrieval for medical policy documents,
enabling evidence-based verification of service line recommendations.
"""

import logging
import re
from dataclasses import dataclass
from typing import List

from rank_bm25 import BM25Okapi

logger = logging.getLogger(__name__)


@dataclass
class Chunk:
    """Text chunk with metadata."""
    
    chunk_id: str
    section_path: str
    chunk_type: str  # "content" | "heading" | "subid"
    content: str


@dataclass
class PolicyEvidenceHit:
    """BM25 search result with relevance score."""
    
    chunk_id: str
    section_path: str
    content: str
    score: float
    rank: int


class PolicyBM25Retriever:
    """BM25 lexical search retriever for policy text.
    
    This retriever chunks policy text with overlap, builds a BM25 index,
    and provides search functionality for policy verification.
    """
    
    def __init__(
        self,
        policy_text: str,
        max_words: int = 650,
        overlap_words: int = 80,
        k1: float = 1.5,
        b: float = 0.75,
    ):
        """Initialize BM25 retriever.
        
        Args:
            policy_text: Raw policy text to index
            max_words: Maximum words per chunk
            overlap_words: Number of overlapping words between chunks
            k1: BM25 term frequency saturation parameter
            b: BM25 length normalization parameter
        """
        self.max_words = max_words
        self.overlap_words = overlap_words
        self.k1 = k1
        self.b = b
        
        # Normalize and chunk text
        normalized_text = self._normalize_text(policy_text)
        self.chunks = self._chunk_text_with_overlap(normalized_text)
        
        logger.info(f"Created {len(self.chunks)} chunks from policy text ({len(policy_text)} chars)")
        
        # Tokenize chunks
        self.tokenized_chunks = [self._tokenize(chunk.content) for chunk in self.chunks]
        
        # Build BM25 index
        self.bm25 = BM25Okapi(
            self.tokenized_chunks,
            k1=self.k1,
            b=self.b,
        )
        
        logger.info("BM25 index built successfully")
    
    def search(
        self,
        query: str,
        top_k: int = 5,
        min_score: float = 0.0,
    ) -> List[PolicyEvidenceHit]:
        """Search policy text using BM25.
        
        Args:
            query: Search query string
            top_k: Number of top results to return
            min_score: Minimum BM25 score threshold
            
        Returns:
            List of PolicyEvidenceHit objects sorted by relevance
        """
        # Tokenize query
        query_tokens = self._tokenize(query)
        
        # Get BM25 scores
        scores = self.bm25.get_scores(query_tokens)
        
        # Get top-k indices
        top_indices = sorted(
            range(len(scores)),
            key=lambda i: scores[i],
            reverse=True
        )[:top_k]
        
        # Build results
        results = []
        for rank, idx in enumerate(top_indices, start=1):
            score = scores[idx]
            
            # Skip if below threshold
            if score < min_score:
                continue
            
            chunk = self.chunks[idx]
            results.append(PolicyEvidenceHit(
                chunk_id=chunk.chunk_id,
                section_path=chunk.section_path,
                content=chunk.content,
                score=float(score),
                rank=rank,
            ))
        
        logger.debug(f"BM25 search returned {len(results)} results for query: {query[:50]}...")
        
        return results
    
    def _normalize_text(self, text: str) -> str:
        """Normalize policy text by removing boilerplate.
        
        Args:
            text: Raw policy text
            
        Returns:
            Normalized text
        """
        # Remove common boilerplate patterns
        boilerplate_patterns = [
            r"Copyright \d{4}.*?All rights reserved\.",
            r"Confidential and Proprietary.*?\n",
            r"Page \d+ of \d+",
            r"Effective Date:.*?\n",
            r"Last Updated:.*?\n",
        ]
        
        normalized = text
        for pattern in boilerplate_patterns:
            normalized = re.sub(pattern, "", normalized, flags=re.IGNORECASE)
        
        # Normalize whitespace
        normalized = re.sub(r'\s+', ' ', normalized)
        normalized = normalized.strip()
        
        return normalized
    
    def _chunk_text_with_overlap(self, text: str) -> List[Chunk]:
        """Chunk text with word-level overlap.
        
        Args:
            text: Normalized policy text
            
        Returns:
            List of Chunk objects
        """
        # Split into words
        words = text.split()
        chunks = []
        
        # Track section headings (simple heuristic: all-caps lines or numbered sections)
        current_section = "Policy Text"
        
        chunk_num = 0
        i = 0
        
        while i < len(words):
            # Get chunk words
            chunk_words = words[i:i + self.max_words]
            chunk_text = " ".join(chunk_words)
            
            # Detect section headings (simple heuristic)
            # Look for patterns like "SECTION 1:", "Coverage Criteria:", etc.
            section_match = re.search(
                r'(SECTION \d+|Coverage Criteria|Medical Necessity|Exclusions|Documentation Requirements):?',
                chunk_text,
                re.IGNORECASE
            )
            if section_match:
                current_section = section_match.group(1)
            
            # Create chunk
            chunk_num += 1
            chunks.append(Chunk(
                chunk_id=f"chunk_{chunk_num}",
                section_path=current_section,
                chunk_type="content",
                content=chunk_text,
            ))
            
            # Move forward with overlap
            step = max(1, self.max_words - self.overlap_words)
            i += step
        
        return chunks
    
    def _tokenize(self, text: str) -> List[str]:
        """Tokenize text for BM25.
        
        Simple whitespace tokenization with lowercasing.
        
        Args:
            text: Text to tokenize
            
        Returns:
            List of tokens
        """
        # Lowercase and split on whitespace
        tokens = text.lower().split()
        
        # Remove punctuation from tokens
        tokens = [re.sub(r'[^\w\s]', '', token) for token in tokens]
        
        # Remove empty tokens
        tokens = [token for token in tokens if token]
        
        return tokens


def build_bm25_retriever(
    policy_text: str,
    max_words: int = 650,
    overlap_words: int = 80,
) -> PolicyBM25Retriever:
    """Build BM25 retriever from policy text.
    
    Convenience function for creating a retriever with default parameters.
    
    Args:
        policy_text: Raw policy text
        max_words: Maximum words per chunk (default: 650)
        overlap_words: Overlapping words between chunks (default: 80)
        
    Returns:
        Configured PolicyBM25Retriever instance
    """
    return PolicyBM25Retriever(
        policy_text=policy_text,
        max_words=max_words,
        overlap_words=overlap_words,
    )
