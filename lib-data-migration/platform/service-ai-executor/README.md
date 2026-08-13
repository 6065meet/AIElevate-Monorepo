# Service-AI-Executor

Python Microservice Application To Periodically Execute Workflows

## Introduction
Service-AI-Executor is an asynchronous Python microservice that automates the execution of AI workflows. It is deployed as an hourly Kubernetes CronJob and integrates with a data indexing service and a workflow engine (Dify) to find, run, and log workflows based on their scheduling metadata.

## Key Features

- **Hands Off**: Automated detection of due workflows
- **Performant**: Asynchronous execution for performance
- **Resilient**: Built-in retry mechanism
- **High Visibility**: Detailed logging for all operations

## Global Architecture

```bash

+-------------------+ +----------------+
| Executor Service  | |  Data Service  |
| (FastAPI) |<------->| (FastAPI)      |
+-------------------+ +----------------+
|
v
+----------+
| Dify API |
| (REST)   |
+----------+

```
                |

## How It Works

1. Starts up and initializes the API clients.
2. Queries the data service for workflows due to run.
3. Executes each workflow through the Dify API.
4. Logs the success or failure into Elasticsearch.
5. Updates the `last_run_time` on successful executions.

## Retry Mechanism

The retry strategy is as follows:

- First attempt: immediately
- Second attempt: after 30 seconds
- Third attempt: after 90 seconds
- Maximum attempts: 3

Retries are managed using the `tenacity` library.

## Deployment

This service runs as a Kubernetes CronJob in the Azure Kubernetes Service (`platform-sandbox-cluster`). It executes hourly to process workflows due to run.

### Example CronJob Schedule

```yaml
schedule: "0 * * * *"  # Every hour
```

Environment variables and credentials should be configured using Kubernetes Secrets.

## Local Development

1. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

2. Create a `.env` file:
   ```env
   DATA_URL=https://data-service.example.com
   DIFY_URL=https://dify-service.example.com
   ELASTIC_INDEX=workflows-index
   ```

3. Run the application:
   ```bash
   python app/main.py
   ```

## Project Structure

```
app
├── core
│   └── config.py
├── main.py
├── managers
│   ├── execution.py
│   └── retrieval.py
├── services
│   ├── data.py
│   └── dify.py
└── utils
    └── retry.py
```


## Notes

- Logs and metrics are stored in Elasticsearch for traceability.
- Missing or malformed workflow data (e.g., missing `api_key`) will cause execution failure with appropriate logging.
- Workflows should define an `interval`, `last_run_time`, and a valid `api_key`.
```

Let me know if you'd like this formatted or packaged differently (e.g., zipped with other documentation).