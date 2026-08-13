# Model-as-a-Service (MaaS) Platform - Complete Repository Architecture Blueprint

Welcome to the definitive technical blueprint and architecture reference for the **Model-as-a-Service (MaaS)** platform. This repository is structured as a high-performance, schema-driven microservices monorepo designed for structured and unstructured AI-driven data processing, LLM orchestration, and dynamic database layers.

---

## 🗺️ 1. Global Repository Directory Map

The monorepo workspace (`tool-master-schema-fix`) is organized into an outer workspace and a central `platform/` directory containing all microservices, shared libraries, SRE tooling, and QA automation resources.

```
tool-master-schema-fix/
├── platform/                             # The core monorepo directory
│   ├── service-ai-gateway/               # Unified REST/Swagger API entry point
│   ├── service-ai-workflow/              # FastAPI Intelligent Agent and pipeline engine
│   ├── service-ai-relational-data/       # Dynamic SQLAlchemy model layer & automatic CRUD server
│   ├── service-ai-data/                  # Elasticsearch CRUD & namespaced indexing wrapper
│   ├── service-ai-llm/                   # OpenAI-compatible API for internally hosted LLMs
│   ├── service-ai-connection-manager/    # Remote database & endpoint connection registry
│   ├── service-ai-mcp-tools-manager/     # Dynamic JSON-based Tool definitions registry
│   ├── service-ai-executor/              # Scheduled CronJob executor for Difys
│   ├── service-ai-claim/                 # Claim data persistence and note-taking service
│   │
│   ├── service-sre-virgo-api/            # Platform SRE management REST API
│   ├── service-sre-virgo-data/           # Platform SRE management database access
│   ├── service-sre-virgo-web/            # Platform SRE management web interface
│   │
│   ├── library-python-common/            # Shared Python utilities, generator & SDKs
│   ├── library-nodejs-common/            # Shared Node.js utility wrappers
│   ├── library-schemas-common/           # Source-of-truth JSON Schemas (common vocabularies)
│   │
│   ├── resource-ai/                      # AI infrastructure configurations & settings
│   ├── resource-cx/                      # Customer experience config & LocalStack support
│   ├── resource-ds/                      # Data science configurations and sandbox notebooks
│   ├── resource-sre/                     # Site Reliability Engineering deployment manifests
│   └── resource-qa-automation-*/         # Web & API automated testing frameworks
│
├── QUICK_START.md                        # Quick developer workflow cheat sheet
├── FILE_INDEX.md                         # Detailed file audit for schema retrieval epic
├── MASTER_SCHEMA_DECORATION.md           # Schema vocabularies and decorators design document
├── IMPLEMENTATION_SUMMARY.md             # Summary of the schema-driven SQL retrieval refactoring
└── MIGRATION_CHECKLIST.md                # Per-entity migration tasks and testing signs
```

---

## ⚙️ 2. Platform Architecture & Services Diagram

The following architecture diagram details how external clients interact with the platform through the `service-ai-gateway`, how the pipeline-driven `service-ai-workflow` coordinates agents, and how platform-level internal services (the **Virgo Ecosystem**) are separated from the dynamic, customer-facing database layers (**non-Virgo**).

```mermaid
graph TD
    %% Client Interfaces
    Clients["User Interfaces <br/> (MS Teams, Slack, Web App)"] -->|REST / WS| Gateway["service-ai-gateway <br/> (FastAPI Gateway)"]

    %% Core Gateway Routing
    Gateway -->|1. Routes Workflows| Workflow["service-ai-workflow <br/> (Agent Executor)"]
    Gateway -->|2. Configures Tools| ToolsMgr["service-ai-mcp-tools-manager"]
    Gateway -->|3. Registry DB Access| ConnMgr["service-ai-connection-manager"]
    Gateway -->|4. Dynamic CRUD REST| RelData["service-ai-relational-data <br/> (SQL Schema Server)"]

    %% Workflow Connections
    Workflow -->|Query Construction| SchemaRetriever["SchemaAwareRetrieverNode"]
    SchemaRetriever -->|Inject Params & Compile SQL| QueryBuilder["SchemaQueryBuilder"]
    QueryBuilder -->|Uses Metadata Definitions| PydanticMaster["MasterSchema Model"]
    
    Workflow -->|Raw Doc Storage| DataClient["service-ai-data"]
    DataClient -->|JSON Docs & Index Name| ES[("Elasticsearch Cluster")]
    
    Workflow -->|Chat Completions| LLMClient["service-ai-llm"]
    LLMClient -->|Direct Execution| TT[("Tenstorrent hardware")]

    %% SRE Management Ecosystem (Virgo)
    SRE["SRE Admins / Deployment"] -->|Configures Platform| VirgoWeb["service-sre-virgo-web"]
    VirgoWeb -->|REST API Requests| VirgoAPI["service-sre-virgo-api"]
    VirgoAPI -->|Data Layer| VirgoData["service-sre-virgo-data"]
    
    style Gateway fill:#003366,stroke:#fff,stroke-width:2px,color:#fff
    style Workflow fill:#4A90E2,stroke:#fff,stroke-width:2px,color:#fff
    style RelData fill:#2ECC71,stroke:#fff,stroke-width:2px,color:#fff
    style VirgoAPI fill:#E67E22,stroke:#fff,stroke-width:2px,color:#fff
    style ES fill:#9B59B6,stroke:#fff,stroke-width:2px,color:#fff
```

---

## 🧠 3. Detailed Microservices Breakdown

### 3.1. `service-ai-workflow` ( Fast-Intelligent Agent Engine )
*   **Purpose**: The central processing and execution system of the MaaS platform. It manages RAG-style pipelines, chargemaster validations, and claim remediation logic.
*   **Concurrency Architecture**:
    *   Optimized for high-throughput, non-blocking asynchronous execution (`asyncio`).
    *   Enforces a strict **Three-Level Nested Semaphore Model** to prevent resource starvation, process thrashing, and backend service abuse:
        1.  `MAX_CONCURRENT_PIPELINES`: Outermost gate controlling active concurrent workflow sessions. Excess requests queue gracefully in the event loop.
        2.  `MAX_CONCURRENT_CLAIMS`: Second-tier gate controlling how many claims process simultaneously inside a single pipeline run.
        3.  `SERVICE_LINE_AGENT_MAX_CONCURRENCY`: Bottom-tier gate limiting LLM completions inside a single claim.
    *   Worst-case LLM request execution is secured via automatic exponential backoff:
        $$\text{Backoff Interval} = \min\left(\text{LLM\_RETRY\_WAIT\_START} \times \text{LLM\_RETRY\_WAIT\_MULTIPLIER}^n, \text{LLM\_RETRY\_MAX\_WAIT}\right)$$
*   **Observability Pipeline**: Completing pipeline nodes buffer data into Redis and flush in batches (defined by `EXECUTION_STEP_BATCH_SIZE` or `EXECUTION_STEP_FLUSH_INTERVAL_SECONDS`) to Elasticsearch to avoid hammering the index.

### 3.2. `service-ai-relational-data` ( Schema-Driven Relational Data Layer )
*   **Purpose**: Exposes a standard, dynamically generated Postgres schema and REST API for all **non-Virgo** data domains.
*   **Step-by-Step Code Generation Pipeline**:
    1.  **Discovery Scan**: `generate_relational_models.py` crawls `library-schemas-common`, filtering out helper folders, entities, and anything in `/virgo`.
    2.  **Model Generation**: Concurrently runs the pydantic and SQLAlchemy generation scripts to produce validation models (`app/generated/pydantic_models/`) and database models (`app/generated/sqlalchemy_models/`).
    3.  **Post-Processing Cleanup**: Solves the keyword collisions that JSON Schemas cause when converted to database layers:
        *   Attributes named `metadata` are regex-renamed to `metadata_` in ORM properties to avoid overriding the SQLAlchemy `metadata` class, while mapping the backend columns correctly: `mapped_column("metadata")`.
        *   Class name sanitization (removes whitespaces and camelCases titles).
        *   Injects missing library imports like `datetime`.
    4.  **Database Migration**: The consolidated model imports inside `app/models/models.py` register with Alembic. Run `poetry run generate-migration` to compare Postgres against SQLAlchemy structures, creating migration files in `migrations/versions/`.
    5.  **Dynamic API Endpoints**: At startup, FastAPI reads all registered models and mounts complete HTTP CRUD routes automatically via `dynamic_router_factory.py`.

---

## 🌟 4. Virgo vs. Non-Virgo Ecosystems

A key design aspect of the MaaS platform is the strict separation between the SRE/Platform administration models (**Virgo**) and the data processing models (**non-Virgo**).

| Ecosystem | Scope | Managed By | Storage/Index | Schema Automation |
| :--- | :--- | :--- | :--- | :--- |
| **Virgo** | Platform infrastructure, teams, roles, SKU licensing, networking rules, user directories, deployment waves, and SRE audit logs. | `service-sre-virgo-*` | Postgres / Elasticsearch (Infrastructure scoped) | Manually modeled or static schemas (rarely changed). |
| **Non-Virgo** | Domain data (Claims, clinical notes, patient encounters, loops, remittances, chargemaster tables). | `service-ai-*` | Postgres (Relational Data) & Elasticsearch (Query search) | Fully automated schema-to-model code-generation pipeline. |

---

## ⚡ 5. Schema-Driven Querying & SQL Retrieval

The platform implements a declarative querying model where database structure, validation logic, and query structures reside within the same JSON schema using custom decorators: `x-collection` and `x-discovery`.

### 5.1. The Extension Vocabularies
*   **`x-collection`**: Sourcing meta-information telling the backend *where* the data comes from and *how* to load it. It supports structured parameters or raw templates:
    ```json
    "x-collection": {
      "source": "MSSQL",
      "sql_table": "dbo.encounter",
      "query": {
        "select": ["encounter_id", "admit_date", "patient_id"],
        "from": "dbo.encounter",
        "where": ["encounter_id = '{ENCOUNTER_ID}'"]
      }
    }
    ```
*   **`x-discovery`**: Semantic definitions used by AI Agents to dynamically map or validate elements when connecting to a brand-new, unrecognized EHR platform:
    ```json
    "x-discovery": {
      "semantic_type": "admit_timestamp",
      "alternative_names": ["admission_date", "admit_dt", "checkin_time"],
      "description_for_llm": "Timestamp indicating when the patient was formally admitted."
    }
    ```

### 5.2. Query Builder Execution Flow
When a workflow node queries a relational database, the `SchemaAwareRetrieverNode` coordinates with the `SchemaQueryBuilder` to dynamically resolve, parameterize, and validate the data:

```
[Workflow Node Execution]
       │
       ▼
[query_from_schema(schema_path="remediation.denied_claims", claim_id="123")]
       │
       ▼
[SchemaQueryBuilder.get_query()]
       │
       ├─► 1. Load Pydantic Generated MasterSchema metadata
       ├─► 2. Resolve field-level mapping (extracting sql_template or query spec)
       └─► 3. Regex substitute placeholders: {CLAIM_ID} -> '123'
       │
       ▼
[Execute raw rendered SQL through DataServiceClient]
       │
       ▼
[Extract rows: list[dict]]
       │
       ▼
[Resolve Pydantic model for schema_path from Model Registry]
       │
       ├─► Model Found: Validate rows using model.model_validate() -> return list[BaseModel]
       └─► Model Unmapped: Return raw list[dict] (Safe fallback)
```

---

## 🛠️ 6. Developer Guidelines & Commands

### 6.1. System Commands & Local Development
All commands should be executed from the `platform` folder:

```bash
# Clone and prepare workspace
git clone https://github.com/Ailevate-LLC/platform.git
cd platform

# Install all Python and Node.js dependencies
make install

# Start LocalStack environment preset for SRE / workflow services
make stack-start PRESET=ai ENV=dev
```

### 6.2. Schema Generation & Migrations
When adding new fields to the schema, execute the relational data code-generator to align models:

```bash
# Run from within service-ai-relational-data directory
poetry run python scripts/generate_relational_models.py

# Generate database migrations via Alembic
poetry run generate-migration -m "add_new_schema_attributes"

# Apply migrations to local Postgres instance
poetry run alembic upgrade head
```

### 6.3. Running Tests
Ensure robust test validation when refactoring gateways or utility builders:

```bash
# Run all tests in the workflow microservice
poetry run python -m pytest tests -v

# Run with full coverage reports
poetry run python -m pytest tests --cov=app --cov-report=html
```

> [!NOTE]
> Since the workflow platform handles concurrent, time-sensitive asyncio operations, always write non-blocking unit tests using standard async fixtures: `async def test_something(async_client): ...`.

> [!WARNING]
> Do not modify files in `app/generated/` directories manually. These files are subject to being overwritten during the schema build scripts. Perform structural adaptations in `generate_relational_models.py` or modify the source JSON schemas in `library-schemas-common`.
