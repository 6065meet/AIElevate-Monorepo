import os
import sys
import json
import math
import re
import logging
import time
from typing import List, Dict, Any, Tuple
from collections import Counter
from elasticsearch import Elasticsearch

# Add project root to path for imports
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from utils import PolicyBotInput
from local_llm_client import LLMClientQwen3Azure

# Configure Logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")

class CAREngine:
    def __init__(self):
        self.llm_client = LLMClientQwen3Azure()
        self.corpus = []  # List of augmented PolicyBot plans
        self.vector_cache = {} # Cache for TF-IDF vectors
        
        # Initialize ES connection for fetching master plans
        self.es_host = os.getenv("ES_HOST", "https://localhost:9200")
        self.es_user = os.getenv("ES_USER")
        self.es_password = os.getenv("ES_PASSWORD")
        self.es_index = os.getenv("BASELINE_INDEX", "dm_master_schema")
        
        es_kwargs = {"hosts": [self.es_host], "verify_certs": False}
        if self.es_user and self.es_password:
            es_kwargs["basic_auth"] = (self.es_user, self.es_password)
        self.es = Elasticsearch(**es_kwargs)

    def _tokenize(self, text: str) -> List[str]:
        """Simple tokenizer."""
        if not text: return []
        return re.findall(r'\\b\\w+\\b', text.lower())

    def _compute_tf(self, text: str) -> Dict[str, float]:
        """Compute Term Frequency."""
        tokens = self._tokenize(text)
        if not tokens: return {}
        count = Counter(tokens)
        total = len(tokens)
        return {k: v / total for k, v in count.items()}

    def _compute_idf(self, corpus_docs: List[str]) -> Dict[str, float]:
        """Compute Inverse Document Frequency."""
        N = len(corpus_docs)
        idf = {}
        all_tokens = set()
        for doc in corpus_docs:
            all_tokens.update(self._tokenize(doc))
        
        for t in all_tokens:
            df = sum(1 for doc in corpus_docs if t in self._tokenize(doc))
            idf[t] = math.log(N / (df + 1)) # +1 smoothing
        return idf

    def _cosine_similarity(self, vec1: Dict[str, float], vec2: Dict[str, float]) -> float:
        """Compute Cosine Similarity between two TF-IDF vectors."""
        intersection = set(vec1.keys()) & set(vec2.keys())
        numerator = sum(vec1[x] * vec2[x] for x in intersection)
        
        sum1 = sum(v**2 for v in vec1.values())
        sum2 = sum(v**2 for v in vec2.values())
        denominator = math.sqrt(sum1) * math.sqrt(sum2)
        
        if not denominator: return 0.0
        return numerator / denominator

    def augment_corpus(self, plans: List[Dict[str, Any]], cache_file: str = "corpus_augmented.json"):
        """
        Stage 1 (Corpus): Augment PolicyBot plans with descriptions.
        Supports resuming and incremental saving.
        """
        # Load existing cache if available
        if os.path.exists(cache_file):
            logging.info(f"Loading existing corpus from {cache_file}...")
            try:
                with open(cache_file, "r") as f:
                    self.corpus = json.load(f)
            except json.JSONDecodeError:
                logging.warning(f"Corrupt cache file {cache_file}, starting fresh.")
                self.corpus = []
        else:
            self.corpus = []

        # Create lookup set for existing plans (using 'id' if available, else 'name')
        existing_ids = set()
        for item in self.corpus:
            if item.get("original", {}).get("id"):
                existing_ids.add(item["original"]["id"])
            elif item.get("original", {}).get("name"):
                 existing_ids.add(item["original"]["name"])

        logging.info(f"Augmenting {len(plans)} plans via LLM (Found {len(existing_ids)} already cached)...")
        
        for i, p in enumerate(plans):
            plan_id = p.get("id")
            plan_name = p.get("name", "Unknown")
            
            # Check if already processed
            if plan_id and plan_id in existing_ids:
                continue
            if not plan_id and plan_name in existing_ids:
                continue

            payer_name = p.get("payer_name", "Unknown Payer") # Ensure we get payer if available
            
            prompt = f"""You are a healthcare data expert. Describe the following health insurance plan in a way that helps with search matching. 
            
            Plan Name: "{plan_name}"
            Payer: "{payer_name}"
            
            Return a JSON object with:
            - \\"description\\": A detailed and comprehensive semantic description of the plan, including its key features, target audience, and any other relevant information. For example, 'A Medicare Advantage HMO plan designed for seniors, administered by UnitedHealthcare, offering a network of doctors and hospitals, and including prescription drug coverage.'
            - \\"keywords\\": A list of 10-15 identifying keywords (synonyms, acronyms, parent companies).
            - \\"category\\": One of [\\"MEDICARE\\", \\"MEDICAID\\", \\"COMMERCIAL\\", \\"EXCHANGE\\", \\"TRICARE\\", \\"WORKCOMP\\", \\"OTHER\\"]
            """
            
            schema = {
                "type": "object",
                "properties": {
                    "description": {"type": "string"},
                    "keywords": {"type": "array", "items": {"type": "string"}},
                    "category": {"type": "string"}
                },
                "required": ["description", "keywords", "category"]
            }

            try:
                resp_str = self.llm_client.chat_completion(
                    messages=[{"role": "user", "content": prompt}],
                    response_schema=schema
                )
                aug_data = json.loads(resp_str)
                
                # Create the "Document" text for TF-IDF
                doc_text = f"{plan_name} {payer_name} {aug_data['description']} {' '.join(aug_data['keywords'])}"
                
                new_entry = {
                    "original": p,
                    "augmented": aug_data,
                    "doc_text": doc_text
                }
                
                self.corpus.append(new_entry)
                if plan_id: existing_ids.add(plan_id)
                else: existing_ids.add(plan_name)
                
                print(f"✅ Augmented [{i+1}/{len(plans)}]: {plan_name}")
                
                # Incremental Save every 5 items
                if len(self.corpus) % 5 == 0:
                    with open(cache_file, "w") as f:
                        json.dump(self.corpus, f, indent=2)
                        
            except Exception as e:
                logging.error(f"Failed to augment {plan_name}: {e}")
                # Fallback but don't add to existing_ids so we retry later? 
                # Or add with fallback data? Let's add with fallback to avoid infinite loops.
                doc_text = f"{plan_name} {payer_name}"
                fallback_entry = {
                    "original": p,
                    "augmented": {"description": "Fallback", "keywords": [], "category": "OTHER"},
                    "doc_text": doc_text
                }
                self.corpus.append(fallback_entry)
                if plan_id: existing_ids.add(plan_id)
                else: existing_ids.add(plan_name)
                
                # Save on error too to capture fallback
                with open(cache_file, "w") as f:
                    json.dump(self.corpus, f, indent=2)

        # Final Save
        try:
            with open(cache_file, "w") as f:
                json.dump(self.corpus, f, indent=2)
        except Exception as e:
            logging.error(f"Could not save cache: {e}")

    def fetch_unique_nextgen_plans(self) -> List[str]:
        """
        Fetches all distinct payer/plan names from the master_schema index in Elasticsearch.
        Checks 'claim.loop2000b.payer.name' and 'claim.plan.name'.
        """
        logging.info("Fetching distinct plan names from Elasticsearch...")
        unique_plans = set()
        
        # We try aggregation on two common fields
        # Note: If these fields are text, we need the .keyword subfield for aggregation
        fields_to_check = ["claim.loop2000b.payer.name.keyword", "claim.plan.name.keyword"]
        
        for field in fields_to_check:
            try:
                # Basic terms aggregation
                # Note: size=10000 is a soft limit for terms agg. If more, we'd need composite agg.
                resp = self.es.search(
                    index=self.es_index,
                    size=0,
                    aggs={
                        "distinct_plans": {
                            "terms": {"field": field, "size": 10000}
                        }
                    }
                )
                buckets = resp.get("aggregations", {}).get("distinct_plans", {}).get("buckets", [])
                for b in buckets:
                    if b["key"] and str(b["key"]).strip():
                        unique_plans.add(str(b["key"]).strip())
            except Exception as e:
                logging.warning(f"Failed to aggregate field {field}: {e}")
        
        sorted_plans = sorted(list(unique_plans))
        logging.info(f"Found {len(sorted_plans)} distinct plan names in ES.")
        return sorted_plans

    def augment_query(self, raw_plan_name: str) -> Dict[str, Any]:
        """
        Stage 1 (Query): Augment the unknown NextGen plan name.
        """
        prompt = f"""You are a medical billing expert. Analyze this raw plan name from a claims system and generate search parameters to find the correct payer/plan in a master database.
        
        Raw Input: "{raw_plan_name}"
        
        Return a JSON object with:
        - \\"definition\\": What this plan likely refers to.
        - \\"keywords\\": List of search terms (expand abbreviations, e.g. \\"MCR\\" -> \\"Medicare\\").
        - \\"regex_positive\\": A regex pattern string (Python style) that would match this plan strongly.
        - \\"regex_negative\\": A regex pattern string to exclude false positives (optional, can be null).
        """
        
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

    def search(self, raw_plan_name: str, top_n: int = 3) -> List[Dict[str, Any]]:
        """
        Stage 2: Deterministic Search (TF-IDF + Regex)
        """
        # 1. Augment Query
        q_aug = self.augment_query(raw_plan_name)
        logging.info(f"Query Augmented: {json.dumps(q_aug, indent=2)}")
        
        query_text = f"{raw_plan_name} {q_aug['definition']} {' '.join(q_aug['keywords'])}"
        
        # 2. Prepare Corpus Vectors (Lazy init)
        corpus_texts = [item["doc_text"] for item in self.corpus]
        # Adding query to corpus to compute IDF across the set? 
        # Standard TF-IDF trains on corpus.
        idf = self._compute_idf(corpus_texts)
        
        # Vectorize Corpus
        corpus_vecs = []
        for text in corpus_texts:
            tf = self._compute_tf(text)
            vec = {k: v * idf.get(k, 0) for k, v in tf.items()}
            corpus_vecs.append(vec)
            
        # Vectorize Query
        q_tf = self._compute_tf(query_text)
        q_vec = {k: v * idf.get(k, 0) for k, v in q_tf.items()}
        
        # 3. Scoring
        results = []
        for i, item in enumerate(self.corpus):
            # A. Cosine Score
            sem_score = self._cosine_similarity(q_vec, corpus_vecs[i])
            
            # B. Regex Score
            reg_score = 0.0
            doc_str = item["doc_text"].lower() # Search against augmented text
            
            try:
                if q_aug["regex_positive"] and re.search(q_aug["regex_positive"], doc_str, re.IGNORECASE):
                    reg_score += 1.0
                if q_aug["regex_negative"] and re.search(q_aug["regex_negative"], doc_str, re.IGNORECASE):
                    reg_score -= 1.0 # Heavy penalty
            except re.error:
                logging.warning(f"Invalid regex from LLM: {q_aug['regex_positive']}")

            # Normalize regex score roughly to [0, 1] (clamped)
            reg_score = max(0.0, min(1.0, reg_score))
            
            # C. Composite Score (70% Semantic, 30% Regex)
            final_score = (0.7 * sem_score) + (0.3 * reg_score)
            
            results.append({
                "plan": item["original"]["name"],
                "id": item["original"].get("id"),
                "score": final_score,
                "semantic_score": sem_score,
                "regex_score": reg_score,
                "augmented_data": item["augmented"]
            })
            
        # Sort and return top N
        results.sort(key=lambda x: x["score"], reverse=True)
        return results[:top_n]

def main():
    engine = CAREngine()
    
    # 1. Fetch Plans
    print("📡 Fetching PolicyBot plans...")
    pb_input = PolicyBotInput()
    # Fetch all (high limit)
    plans = pb_input.fetch_plans(limit=5000) 
    print(f"Loaded {len(plans)} plans from PolicyBot.")
    
    # 2. Augment Corpus
    print("🧠 Augmenting Corpus...")
    engine.augment_corpus(plans, cache_file="corpus_augmented.json")
    
    # 3. Fetch Test Cases (Real Plans from ES)
    print("📡 Fetching distinct plans from Master Schema...")
    test_cases = engine.fetch_unique_nextgen_plans()
    
    if not test_cases:
        print("⚠️ No plans found in ES (or connection failed). Using fallback test cases.")
        test_cases = [
            "Smart Health PPO",
            "Blue Cross Federal",
            "Medicaid NHIC",
            "AARP MCR Advantage HMO",
            "UnitedHealthcare Dual Complete"
        ]
    
    # 4. Run Search
    print(f"\\n🔍 Running CAR Search for {len(test_cases)} plans...")
    
    # Optional: Save results to CSV for analysis
    all_results = []
    
    for i, tc in enumerate(test_cases):
        print(f"\\n--- [{i+1}/{len(test_cases)}] Mapping: '{tc}' ---")
        try:
            matches = engine.search(tc, top_n=1) # Just get top 1 for bulk analysis
            if matches:
                m = matches[0]
                print(f"   👉 {m['plan']} (Score: {m['score']:.4f})")
                all_results.append({
                    "raw_plan": tc,
                    "matched_plan": m["plan"],
                    "score": m["score"],
                    "semantic": m["semantic_score"],
                    "regex": m["regex_score"]
                })
            else:
                print("   ❌ No match found.")
                all_results.append({
                    "raw_plan": tc,
                    "matched_plan": None,
                    "score": 0
                })
        except Exception as e:
            logging.error(f"Error processing {tc}: {e}")

    # Save summary
    try:
        import pandas as pd
        df = pd.DataFrame(all_results)
        df.to_csv("car_mapping_results.csv", index=False)
        print("\\n✅ Results saved to car_mapping_results.csv")
    except ImportError:
        print("\\n⚠️ pandas not found, skipping CSV save.")

if __name__ == "__main__":
    main()