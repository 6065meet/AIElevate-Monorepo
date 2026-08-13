import os
import json
import re
import logging
from typing import List, Dict, Any

from haystack import component
from haystack.dataclasses import Document

from local_llm_client import LLMClientQwen3Azure
from utils import compute_tf, compute_idf, cosine_similarity
from .prompts import AUGMENT_QUERY_PROMPT
from .models import DynamicPlanMappingOutput

# Configure Logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")

@component
class DynamicPlanMapping:
    """
    A Haystack component that performs dynamic plan mapping using LLM-augmented
    TF-IDF and regex matching.
    """

    def __init__(self, llm_client: Any, corpus_path: str = "corpus_augmented.json"):
        """
        Initializes the DynamicPlanMapping component.

        :param llm_client: An instance of an LLM client (e.g., LLMClientQwen3Azure).
        :param corpus_path: The path to the augmented corpus JSON file.
        """
        self.llm_client = llm_client
        self.corpus_path = corpus_path
        self.corpus = []
        self.idf = {}
        self.corpus_vectors = []
        self._load_corpus()

    def _load_corpus(self):
        """Loads the augmented corpus and pre-computes IDF and corpus vectors."""
        if not os.path.exists(self.corpus_path):
            logging.error(f"Corpus file not found at {self.corpus_path}. Please run build_corpus.py first.")
            return

        logging.info(f"Loading augmented corpus from {self.corpus_path}...")
        try:
            with open(self.corpus_path, "r") as f:
                self.corpus = json.load(f)
        except json.JSONDecodeError:
            logging.error(f"Corrupt corpus file {self.corpus_path}. Please run build_corpus.py again.")
            self.corpus = []
            return
        
        corpus_texts = [item["doc_text"] for item in self.corpus]
        self.idf = compute_idf(corpus_texts)
        self.corpus_vectors = []
        for text in corpus_texts:
            tf = compute_tf(text)
            vec = {k: v * self.idf.get(k, 0) for k, v in tf.items()}
            self.corpus_vectors.append(vec)
        logging.info(f"Loaded {len(self.corpus)} documents into the corpus.")

    def _augment_query(self, raw_plan_name: str) -> Dict[str, Any]:
        """
        Augment the unknown NextGen plan name using the LLM.
        """
        prompt = AUGMENT_QUERY_PROMPT.format(raw_plan_name=raw_plan_name)
        
        schema = {
            "type": "object",
            "properties": {
                "definition": {"type": "string"},
                "keywords": {"type": "array", "items": {"type": "string"}},
                "regex_positive": {"type": "string"},
                "regex_negative": {"type": "string", "nullable": True}
            },
            "required": ["definition", "keywords", "regex_positive"]
        }

        try:
            resp_str = self.llm_client.chat_completion(
                messages=[{"role": "user", "content": prompt}],
                response_schema=schema
            )
            return json.loads(resp_str)
        except Exception as e:
            logging.error(f"Query augmentation failed for {raw_plan_name}: {e}")
            return {
                "definition": raw_plan_name,
                "keywords": [raw_plan_name],
                "regex_positive": re.escape(raw_plan_name),
                "regex_negative": None
            }

    @component.output_types(result=DynamicPlanMappingOutput)
    def run(self, raw_plan_name: str):
        """
        Performs the search for the best matching plan.

        :param raw_plan_name: The raw plan name to search for.
        :return: A dictionary containing the top matching plan's ID, name, and scores.
        """
        if not self.corpus:
            logging.warning("Corpus is empty. Cannot perform search.")
            return {"result": DynamicPlanMappingOutput(plan_id=None, plan_name=None, score=0.0, semantic_score=0.0, regex_score=0.0)}

        q_aug = self._augment_query(raw_plan_name)
        logging.info(f"Query Augmented: {json.dumps(q_aug, indent=2)}")
        
        query_text = f"{raw_plan_name} {q_aug['definition']} {' '.join(q_aug['keywords'])}"
        
        q_tf = compute_tf(query_text)
        q_vec = {k: v * self.idf.get(k, 0) for k, v in q_tf.items()}
        
        results = []
        for i, item in enumerate(self.corpus):
            sem_score = cosine_similarity(q_vec, self.corpus_vectors[i])
            
            reg_score = 0.0
            doc_str = item["doc_text"].lower()
            
            try:
                if q_aug["regex_positive"] and re.search(q_aug["regex_positive"], doc_str, re.IGNORECASE):
                    reg_score += 1.0
                if q_aug["regex_negative"] and re.search(q_aug["regex_negative"], doc_str, re.IGNORECASE):
                    reg_score -= 1.0
            except re.error:
                logging.warning(f"Invalid regex from LLM: {q_aug['regex_positive']}")

            reg_score = max(0.0, min(1.0, reg_score))
            final_score = (0.7 * sem_score) + (0.3 * reg_score)
            
            results.append({
                "plan_name": item["original"]["name"],
                "plan_id": item["original"].get("id"),
                "score": final_score,
                "semantic_score": sem_score,
                "regex_score": reg_score,
            })
            
        results.sort(key=lambda x: x["score"], reverse=True)
        
        if results:
            top_result = results[0]
            return {"result": DynamicPlanMappingOutput(**top_result)}
        else:
            return {"result": DynamicPlanMappingOutput(plan_id=None, plan_name=None, score=0.0, semantic_score=0.0, regex_score=0.0)}
