# Data Analysis: payers.csv

## Executive Summary
This analysis was conducted to understand the distribution and quality of the raw payer names within `payers.csv` to better inform the testing and validation strategy for the CAR (Corpus and Rules) Engine.

## Statistical Findings
- **Total Records**: 2,062
- **Unique Payer Names**: 1,863
- **Null Values**: 0 (High data integrity in the name field)
- **Volume Distribution**:
    - **Mean Patient Count**: 204
    - **Median Patient Count**: 6
    - **Standard Deviation**: 2,279
    - **Skewness**: Extremely high positive skew, indicating a classic "Head and Long-Tail" distribution.

### The "Head" (High Volume)
The top 5 payers represent a disproportionate amount of the total patient volume:
1. **Medicare Part B** (81,657 patients)
2. **Blue Cross** (50,391 patients)
3. **Medicaid NHIC** (23,144 patients)
4. **Scott And White Health Plan** (16,717 patients)
5. **Humana Choice PPO Medicare** (13,208 patients)

### The "Long Tail" (Low Volume)
Over 50% of the dataset consists of payers with 6 or fewer patients. These names often contain more noise, system-specific annotations, or temporal markers (e.g., "Tricare (DOS Prior To 1-1-2025)").

## Key Insights
1. **Semantic Redundancy**: There are approximately 200 duplicate names across different IDs, suggesting that the mapping engine must be able to resolve many-to-one relationships effectively.
2. **Naming Variability**: The dataset includes a mix of clean brand names and highly specific, "noisy" system names, which is an ideal testbed for the LLM-augmented retrieval pipeline.

## Strategic Recommendation
To ensure the mapping pipeline is both business-critical and robust, the following testing strategy is recommended:

1. **Prioritized Validation (The Head)**: Sample the top **N** (e.g., top 50) payers by `patient_count`. Achieving high accuracy here ensures the majority of the business volume is handled correctly.
2. **Robustness Testing (The Tail)**: Randomly sample payers from the lower quartiles. This will test the LLM's ability to "reason" through ambiguous, rare, or poorly formatted plan names that haven't been seen frequently.
3. **Automated Iteration**: Modify the `run.py` script to accept this CSV as input, allowing for bulk execution and scoring against the augmented corpus.
