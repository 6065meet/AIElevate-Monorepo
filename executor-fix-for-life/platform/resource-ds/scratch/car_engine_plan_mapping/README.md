# Dynamic Plan Mapping Pipeline

## Overview

This project implements a sophisticated Haystack pipeline to solve a critical business problem: mapping raw, often ambiguous, health insurance plan names to a canonical master list of plans.

Instead of relying on simple keyword matching or traditional vector search, this pipeline uses a hybrid retrieval architecture called the "CAR Engine" (Corpus and Rules). It leverages Large Language Models (LLMs) to enrich both the search queries and the corpus itself, followed by a fast, deterministic search that combines semantic similarity (TF-IDF) with rule-based pattern matching (Regex).

This approach provides a high degree of accuracy, interpretability, and speed, as the expensive LLM calls are primarily used in an offline "augmentation" step.

For a deep dive into the underlying architecture, please refer to the [CAR Engine technical documentation](car_engine.md).

## How It Works

The process is divided into two main stages:

**1. Offline Corpus Augmentation (`build_corpus.py`)**
This is a one-time preprocessing step that creates the knowledge base for the search engine.
- It fetches a master list of plans from the PolicyBot API.
- For each plan, it uses an LLM to generate a rich semantic description, relevant keywords, and a category.
- This augmented data is then saved to `corpus_augmented.json`, which serves as the searchable corpus.

**2. Real-time Dynamic Mapping (`run.py`)**
This is the main pipeline that performs the live search.
- It takes a raw plan name as input.
- **Query Augmentation:** It uses an LLM to analyze the raw plan name and generate a structured search query, including a likely definition, a list of keyword variations, and positive/negative regex patterns.
- **Hybrid Search:** It then performs a hybrid search over the augmented corpus:
    - **Semantic Score (70% weight):** Calculates the TF-IDF cosine similarity between the augmented query and the augmented documents in the corpus.
    - **Regex Score (30% weight):** Scores documents based on the LLM-generated regex patterns.
- The component returns the top-scoring plan from the master list, along with its ID and the scoring details.

## Project Structure

```
.
├── components/
│   └── dynamic_plan_mapping/
│       ├── component.py        # Defines the DynamicPlanMapping Haystack component.
│       ├── models.py           # Defines the Pydantic output model for the component.
│       └── prompts.py          # Contains the prompt template for query augmentation.
├── __init__.py                 # Makes the project an importable Python package.
├── build_corpus.py             # Script to run the offline corpus augmentation.
├── run.py                      # Main script to define and execute the mapping pipeline.
├── utils.py                    # Shared utility functions (NLP helpers, API clients).
├── local_llm_client.py         # Client for interacting with the LLM.
├── requirements.txt            # Python dependencies.
├── corpus_augmented.json       # The generated knowledge base (output of build_corpus.py).
├── car_engine.md               # In-depth technical documentation of the CAR Engine architecture.
└── .env                        # For storing environment variables (API keys, URLs).
```

## Setup and Usage

Follow these steps to set up and run the pipeline.

### 1. Prerequisites
- Python 3.9+

### 2. Installation
Install the required Python packages:
```bash
pip install -r requirements.txt
```

### 3. Environment Variables
This project requires several environment variables for connecting to LLMs and data sources. Create a `.env` file in the root of the project directory and add the following, replacing the placeholder values:

```
# LLM Credentials
QWEN3_BASE_URL="your_qwen3_base_url"
QWEN3_API_KEY="your_qwen3_api_key"

# (Optional) Elasticsearch credentials for fetching test cases in build_corpus.py
ES_HOST="your_es_host"
ES_USER="your_es_user"
ES_PASSWORD="your_es_password"
BASELINE_INDEX="your_es_index"

# (Optional) PolicyBot API credentials for fetching master plans in build_corpus.py
POLICYBOT_API_KEY="your_policybot_api_key"
POLICYBOT_BASE_URL="your_policybot_base_url"
```

### 4. Running the Pipeline

**Step 1: Build the Corpus**

Before you can run the main pipeline, you must first generate the augmented corpus. This script will fetch plans, use the LLM to enrich them, and save the result to `corpus_augmented.json`.

Run the following command in your terminal:
```bash
python build_corpus.py
```
*(Note: This step can take a long time depending on the number of plans and the LLM's response speed.)*

**Step 2: Run the Mapping Pipeline**

Once the corpus is built, you can run the main mapping pipeline. This script will use the test cases defined within it to perform the dynamic mapping and print the results.

```bash
python run.py
```

You should see output showing each raw plan name and the corresponding top-matched plan from the corpus, along with its ID and scores.
