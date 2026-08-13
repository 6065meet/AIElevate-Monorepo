import os
import logging
import pandas as pd
from typing import Optional

from haystack import Pipeline
from dotenv import load_dotenv

from .components.mapping_cache.component import MappingCache
from .components.query_augmentor.component import QueryAugmentor
from .components.car_retriever.component import CARRetriever
from .components.mapping_evaluator.component import MappingEvaluator
from .models import MappingResult

load_dotenv()

# Configure Logging
logging.basicConfig(
    level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s"
)
logger = logging.getLogger(__name__)


class PlanMappingPipeline:
    def __init__(self):
        self.pipeline = Pipeline()
        self.cache = MappingCache()
        self._build_pipeline()

    def _build_pipeline(self):
        # 1. Initialize components
        augmentor = QueryAugmentor()
        retriever = CARRetriever(top_k=5)
        evaluator = MappingEvaluator(threshold=1.0)

        # 2. Add to pipeline
        self.pipeline.add_component("cache", self.cache)
        self.pipeline.add_component("augmentor", augmentor)
        self.pipeline.add_component("retriever", retriever)
        self.pipeline.add_component("evaluator", evaluator)

        # 3. Connect components
        # Cache miss triggers the rest of the pipeline
        self.pipeline.connect("cache.miss", "augmentor.raw_plan_name")
        self.pipeline.connect("cache.miss", "retriever.raw_plan_name")
        self.pipeline.connect("cache.miss", "evaluator.raw_plan_name")

        self.pipeline.connect("augmentor.augmented_query", "retriever.augmented_query")
        self.pipeline.connect("retriever.documents", "evaluator.documents")

    def run(
        self,
        raw_plan_name: str,
        payer_number_id: Optional[str] = None,
        insurance_type_code: Optional[str] = None,
    ) -> MappingResult:
        """
        Runs the pipeline for a single plan name.
        """
        try:
            results = self.pipeline.run(
                data={
                    "cache": {
                        "raw_plan_name": raw_plan_name,
                        "payer_number_id": payer_number_id,
                        "insurance_type_code": insurance_type_code,
                    },
                    "augmentor": {
                        "payer_number_id": payer_number_id,
                        "insurance_type_code": insurance_type_code,
                    },
                    "retriever": {
                        "payer_number_id": payer_number_id,
                        "insurance_type_code": insurance_type_code,
                    },
                    "evaluator": {
                        "payer_number_id": payer_number_id,
                        "insurance_type_code": insurance_type_code,
                    },
                }
            )

            # Check for cache hit
            if "cache" in results and "hit" in results["cache"]:
                return results["cache"]["hit"]

            # Otherwise return evaluator result
            if "evaluator" in results and "result" in results["evaluator"]:
                res = results["evaluator"]["result"]
                if res.plan_id:
                    self.cache.save_mapping(res)
                return res

            return MappingResult(
                status="NO_MATCH", score=0.0, raw_plan_name=raw_plan_name
            )

        except Exception as e:
            logger.error(f"Pipeline execution failed for {raw_plan_name}: {e}")
            return MappingResult(status="ERROR", score=0.0, raw_plan_name=raw_plan_name)

    def run_batch(self, csv_path: str, output_path: str, sample_size: int = 20):
        """
        Runs the pipeline for a sample of plans from a CSV file.
        """
        if not os.path.exists(csv_path):
            logger.error(f"CSV file not found: {csv_path}")
            return

        df = pd.read_csv(csv_path)
        test_data = df.head(sample_size).to_dict("records")

        results_data = []
        for i, row in enumerate(test_data):
            tc = row.get("payer_name")
            p_id = str(row.get("payer_id", ""))
            it_code = str(row.get("insurance_type", ""))

            logger.info(
                f"[{i+1}/{len(test_data)}] Mapping: '{tc}' (ID: {p_id}, Type: {it_code})"
            )
            result = self.run(tc, payer_number_id=p_id, insurance_type_code=it_code)

            results_data.append(
                {
                    "raw_payer_name": tc,
                    "payer_id": p_id,
                    "insurance_type": it_code,
                    "matched_plan_name": result.plan_name,
                    "plan_id": result.plan_id,
                    "score": result.score,
                    "status": result.status,
                    "cached": result.cached,
                }
            )

        output_df = pd.DataFrame(results_data)
        output_df.to_csv(output_path, index=False)
        logger.info(f"Batch processing complete. Results saved to {output_path}")


if __name__ == "__main__":
    from .utils.cache_utils import get_es_client, create_cache_index

    create_cache_index(get_es_client())

    pipeline = PlanMappingPipeline()

    test_plan = "Aetna Medicare"
    res = pipeline.run(test_plan, payer_number_id="12345", insurance_type_code="MC")
    print(f"\nResult for '{test_plan}':")
    print(f"  Plan: {res.plan_name} (ID: {res.plan_id})")
    print(f"  Score: {res.score:.4f}, Status: {res.status}, Cached: {res.cached}")

    csv_file = "scratch/car_engine_plan_mapping/payers.csv"
    if os.path.exists(csv_file):
        pipeline.run_batch(
            csv_file,
            "pipelines/plan_mapping/v1/validation_results_v2.csv",
            sample_size=10,
        )
