"""BM25 lexical search retriever for policy text."""

import math
import re
from dataclasses import dataclass


@dataclass
class Chunk:
    """Text chunk with metadata."""

    chunk_id: str
    section_path: str
    chunk_type: str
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
    """BM25 lexical search retriever for policy text."""

    def __init__(
        self,
        policy_text: str,
        max_words: int = 650,
        overlap_words: int = 80,
        k1: float = 1.5,
        b: float = 0.75,
    ) -> None:
        """Initialize BM25 retriever."""
        self.max_words = max_words
        self.overlap_words = overlap_words
        self.k1 = k1
        self.b = b

        normalized_text = self._normalize_text(policy_text)
        self.chunks = self._chunk_text_with_overlap(normalized_text)
        self.tokenized_chunks = [self._tokenize(chunk.content) for chunk in self.chunks]

        self.doc_count = len(self.tokenized_chunks)
        self.doc_lens = [len(tokens) for tokens in self.tokenized_chunks]
        self.avg_doc_len = (
            (sum(self.doc_lens) / self.doc_count) if self.doc_count else 0.0
        )

        self.tf: list[dict[str, int]] = []
        self.df: dict[str, int] = {}
        for tokens in self.tokenized_chunks:
            tf_doc: dict[str, int] = {}
            seen: set[str] = set()
            for tok in tokens:
                tf_doc[tok] = tf_doc.get(tok, 0) + 1
                if tok not in seen:
                    self.df[tok] = self.df.get(tok, 0) + 1
                    seen.add(tok)
            self.tf.append(tf_doc)

    def search(
        self,
        query: str,
        top_k: int = 5,
        min_score: float = 0.0,
    ) -> list[PolicyEvidenceHit]:
        """Search policy text using BM25."""
        query_tokens = self._tokenize(query)
        scores: list[float] = [0.0] * self.doc_count
        for idx in range(self.doc_count):
            scores[idx] = self._score_doc(idx, query_tokens)

        top_indices = sorted(
            range(len(scores)),
            key=lambda i: scores[i],
            reverse=True,
        )[:top_k]

        results: list[PolicyEvidenceHit] = []
        for rank, idx in enumerate(top_indices, start=1):
            score = scores[idx]
            if score < min_score:
                continue
            chunk = self.chunks[idx]
            results.append(
                PolicyEvidenceHit(
                    chunk_id=chunk.chunk_id,
                    section_path=chunk.section_path,
                    content=chunk.content,
                    score=float(score),
                    rank=rank,
                )
            )
        return results

    def _score_doc(self, doc_idx: int, query_tokens: list[str]) -> float:
        """Compute BM25 score for one document chunk."""
        if not query_tokens or self.doc_count == 0:
            return 0.0
        tf_doc = self.tf[doc_idx]
        dl = self.doc_lens[doc_idx] if self.doc_lens else 0
        score = 0.0
        for tok in query_tokens:
            if tok not in tf_doc:
                continue
            df = self.df.get(tok, 0)
            idf = math.log(1 + (self.doc_count - df + 0.5) / (df + 0.5))
            tf = tf_doc[tok]
            denom = tf + self.k1 * (1 - self.b + self.b * dl / self.avg_doc_len)
            score += idf * (tf * (self.k1 + 1)) / (denom or 1.0)
        return score

    def _normalize_text(self, text: str) -> str:
        """Normalize policy text by removing boilerplate and extra whitespace."""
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
        normalized = re.sub(r"\s+", " ", normalized).strip()
        return normalized

    def _chunk_text_with_overlap(self, text: str) -> list[Chunk]:
        """Chunk text with word-level overlap."""
        words = text.split()
        chunks: list[Chunk] = []
        current_section = "Policy Text"
        i = 0
        chunk_num = 0
        while i < len(words):
            chunk_words = words[i : i + self.max_words]
            chunk_text = " ".join(chunk_words)
            section_match = re.search(
                (
                    r"(SECTION \d+|Coverage Criteria|Medical Necessity|Exclusions|"
                    r"Documentation Requirements):?"
                ),
                chunk_text,
                re.IGNORECASE,
            )
            if section_match:
                current_section = section_match.group(1)
            chunk_num += 1
            chunks.append(
                Chunk(
                    chunk_id=f"chunk_{chunk_num}",
                    section_path=current_section,
                    chunk_type="content",
                    content=chunk_text,
                )
            )
            step = max(1, self.max_words - self.overlap_words)
            i += step
        return chunks

    def _tokenize(self, text: str) -> list[str]:
        """Tokenize text for BM25."""
        tokens = text.lower().split()
        tokens = [re.sub(r"[^\w\s]", "", token) for token in tokens]
        return [token for token in tokens if token]


def build_bm25_retriever(
    policy_text: str,
    max_words: int = 650,
    overlap_words: int = 80,
) -> PolicyBM25Retriever:
    """Build BM25 retriever from policy text."""
    return PolicyBM25Retriever(
        policy_text=policy_text,
        max_words=max_words,
        overlap_words=overlap_words,
    )
