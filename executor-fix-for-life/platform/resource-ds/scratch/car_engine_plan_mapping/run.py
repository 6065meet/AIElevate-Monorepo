import logging
import pandas as pd
import random
from haystack import Pipeline
from local_llm_client import LLMClientQwen3Azure
from components.dynamic_plan_mapping.component import DynamicPlanMapping

# Configure Logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")

def get_test_cases(csv_path="payers.csv", top_n=20, tail_n=10):
    """
    Loads payers from CSV and returns a sample of top-volume and random long-tail plans.
    """
    try:
        df = pd.read_csv(csv_path)
        # Sort by patient count descending
        df_sorted = df.sort_values("patient_count", ascending=False)
        
        # Get the 'Head' (Top N)
        head = df_sorted.head(top_n)["payer_name"].tolist()
        
        # Get the 'Tail' (Random M from the rest)
        tail_pool = df_sorted.iloc[top_n:]
        tail = tail_pool.sample(n=min(tail_n, len(tail_pool)))["payer_name"].tolist()
        
        return head + tail
    except Exception as e:
        logging.error(f"Error loading {csv_path}: {e}")
        return ["Smart Health PPO", "Blue Cross Federal"] # Fallback

def run_pipeline():
    """
    This function initializes and runs the dynamic plan mapping pipeline.
    """
    # 1. Initialize LLM Client
    llm_client = LLMClientQwen3Azure()

    # 2. Build the Haystack Pipeline
    pipeline = Pipeline()
    pipeline.add_component("plan_mapper", DynamicPlanMapping(llm_client=llm_client, corpus_path="corpus_augmented.json"))

    # 3. Get Data-Driven Test Cases
    test_cases = get_test_cases("payers.csv")
    
    print(f"\n🔍 Running Dynamic Plan Mapping for {len(test_cases)} sampled payers...")

    results_data = []

    # 4. Run the Pipeline for each test case
    for i, tc in enumerate(test_cases):
        print(f"\n--- [{i+1}/{len(test_cases)}] Mapping: '{tc}' ---")
        try:
            # Run the pipeline with the current test case
            result = pipeline.run(data={"raw_plan_name": tc})
            
            # Extract and print the result from the component's output
            mapped_plan = result["plan_mapper"]["result"]
            
            row = {
                "raw_payer_name": tc,
                "matched_plan_name": mapped_plan.plan_name,
                "plan_id": mapped_plan.plan_id,
                "final_score": mapped_plan.score,
                "semantic_score": mapped_plan.semantic_score,
                "regex_score": mapped_plan.regex_score
            }
            results_data.append(row)

            if mapped_plan.plan_id:
                print(f"   👉 Matched Plan: {mapped_plan.plan_name} (ID: {mapped_plan.plan_id})")
                print(f"      Score: {mapped_plan.score:.4f}, Semantic: {mapped_plan.semantic_score:.4f}, Regex: {mapped_plan.regex_score:.4f}")
            else:
                print("   ❌ No match found.")

        except Exception as e:
            logging.error(f"Error processing '{tc}': {e}", exc_info=True)

    # 5. Save Validation Results
    if results_data:
        output_file = "payer_mapping_validation.csv"
        pd.DataFrame(results_data).to_csv(output_file, index=False)
        print(f"\n✅ Validation results saved to {output_file}")

if __name__ == "__main__":
    run_pipeline()
