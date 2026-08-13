# API Tests Automation

Automated API test suite for Ailevate's platform using:

- **Python** for API test automation
- **Behave (Gherkin)** for feature-based scenarios

## Default Docker Workflow

Use the reusable Docker runner by default. It keeps Python, Behave, and
Playwright browser dependencies isolated from the host OS.

```bash
make create-container
make run BEHAVE_ARGS='features/organization.feature:36'
make enter-container
make destroy-container
```

- `make create-container` is the first command to run. It creates or starts the
  reusable container, then installs Python requirements and Playwright Chromium.
- `make run` runs `behave` inside the container. Pass scenario paths, tags, or
  formatter options through `BEHAVE_ARGS`. Output is streamed to the terminal
  and written to `resource-qa-automation-api/qa-output.log` by default.
- `make enter-container` opens an interactive shell in the container for
  debugging.
- `make destroy-container` stops and removes the reusable container when you
  need a clean setup.
- `.env.local` is loaded by default for local credentials and Behave `-D`
  settings. Start from `.env.local.example` and keep `.env.local` uncommitted.
- `qa-automation` is the default container name. Override `ENV_FILE`,
  `QA_CONTAINER_NAME`, `QA_CONTAINER_IMAGE`, `QA_CONTAINER_NETWORK`, or
  `QA_OUTPUT_FILE` when you need a separate configuration, runner, image,
  network mode, or output file.
- `QA_CONTAINER_NETWORK=auto` uses host networking on Linux and Docker's
  default network elsewhere. Set it to a Docker network mode when local
  connectivity needs a specific setup.

## Run Tests

Prerequisites:

1. At least two claims must exist within a date range of 30 days from the first
   claim found, as returned by the `POST /kpi/{KPI}` endpoint.
2. Credentials must be available for the SQL and SMB EHR connections. For the
   Docker workflow, put them in `.env.local` instead of repeating all `-D`
   parameters in every command.

Run a specific scenario:

```bash
make run BEHAVE_ARGS='features/organization.feature:36'
```

By default, output is written to `resource-qa-automation-api/qa-output.log`.
Write output to a custom local file when you need to keep multiple runs:

```bash
make run \
  QA_OUTPUT_FILE='qa-org-update.log' \
  BEHAVE_ARGS='features/organization.feature:36'
```

Run a feature file:

```bash
make run BEHAVE_ARGS='features/organization.feature'
```

Run by tag:

```bash
make run BEHAVE_ARGS='--tags="@sanity"'
```

Run Behave directly on the host only when you intentionally avoid Docker:

```bash
behave -D app_url="<application_url>" \
  -D namespace="<backend_service_namespace>" \
  -D user_account_domain="<domain_of_user_accounts_to_be_created>" \
  -D ehr_connection_host="<ehr_connection_host>" \
  -D ehr_connection_port="<ehr_connection_port>" \
  -D ehr_connection_database="<ehr_connection_database>" \
  -D ehr_connection_username="<ehr_connection_username>" \
  -D ehr_connection_password="<ehr_connection_password>" \
  -D smb_connection_host="<smb_connection_host>" \
  -D smb_connection_port="<smb_connection_port>" \
  -D smb_connection_user="<smb_connection_user>" \
  -D smb_connection_share="<smb_connection_share>" \
  -D smb_connection_password="<smb_connection_password>"
```

By default, the API test suite runs against the Test environment using the `ai`
backend service namespace if `app_url` and `namespace` parameters are not
supplied. To run the API test suite against a different environment, provide the
application URL in the `app_url` parameter and the backend service namespace in
the `namespace` parameter.

Use tags to select suites:

- `@sanity`: `automated-sanity-api-test.yaml`
- `@beta`: `automated-beta-api-test.yaml`
- `@intensive`: `automated-intensive-api-test.yaml`
- `not (@beta or @sanity or @intensive)`: `automated-stable-api-test.yaml`

Troubleshooting: If tests fail, check missing parameters supplied to Behave,
incorrect `constants.py` URLs, and tenant/auth access.

## Local Environment File

Create `.env.local` from the example file:

```bash
cp .env.local.example .env.local
```

Fill in the SQL and SMB credentials in `.env.local`. The file is ignored by git
and is loaded automatically by `make run`.

## Manual Host Setup

Use this path only when you explicitly need to run tests directly on the host
instead of Docker.

### Prerequisites

- Python 3.11+
- pip3

### 1. Clone the Repository

```bash
git clone https://github.com/Ailevate-LLC/platform.git
cd platform/resource-qa-automation-api
```

### 2. Install Virtual Environment

For Linux/Mac:

```bash
python3 -m pip3 install virtualenv
```

For Windows:

```bash
python -m pip install virtualenv
```

### 3. Create Virtual Environment

```bash
virtualenv .venv
```

### 4. Activate Virtual Environment

For Linux/Mac:

```bash
source .venv/bin/activate
```

For Windows:

```bash
.venv\Scripts\activate
```

### 5. Install Dependencies

```bash
pip3 install -r requirements.txt
```

### 6. Install Playwright

```bash
playwright install
```

### 7. Run Against Local Setup

To run the API test cases locally against your local setup:

- Ensure your local stack server is running.
- Ensure your environment is configured as described in the manual host setup,
  up to step 6.
- In
  [constants.py](https://github.com/Ailevate-LLC/platform/blob/main/resource-qa-automation-api/constants.py),
  update the backend AI service URLs to point to your local services.
- Provide your local Revenue Recovery application URL and other parameters in
  the Behave command OR set those values in
  [behave.ini](https://github.com/Ailevate-LLC/platform/blob/main/resource-qa-automation-api/behave.ini) file. 

Example: run sanity API tests for `http://localhost:5173`.

```bash
behave -D app_url="http://localhost:5173" \
  -D ehr_connection_host="<ehr_connection_host>" \
  -D ehr_connection_port="<ehr_connection_port>" \
  -D ehr_connection_database="<ehr_connection_database>" \
  -D ehr_connection_username="<ehr_connection_username>" \
  -D ehr_connection_password="<ehr_connection_password>" \
  -D smb_connection_host="<smb_connection_host>" \
  -D smb_connection_port="<smb_connection_port>" \
  -D smb_connection_user="<smb_connection_user>" \
  -D smb_connection_share="<smb_connection_share>" \
  -D smb_connection_password="<smb_connection_password>" \
  --format json.pretty \
  --outfile="results.json" \
  --format html_pretty \
  --outfile="results.html" \
  --format pretty \
  --no-capture-stdout \
  --tags="@sanity"
```

## Folder Structure

```text
project-root/
├── resource-qa-automation-api/
│   ├── config/
│   │   ├── config.py
│   ├── features/
│   │   ├── service_gateway.feature
│   │   └── users.feature
│   ├── helpers/
│   │   ├── __init__.py
│   │   ├── api_request.py
│   │   ├── json_utility.py
│   ├── schema/
│   │   ├── users/
│   │   │   ├── users_accounts_response_schema.json
│   │   │   ├── users_email_response_schema.json
│   ├── steps/
│   │   ├── step_definitions/
│   │   │   ├── users_api_tests/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── users_api.py
│   │   ├── __init__.py
│   ├── __init__.py
│   ├── common_api_steps.py
│   ├── test_data/
│   │   ├── users/
│   │   │   ├── update_user_account_request.json
│   │   │   ├── update_user_account_response_success.json
│   ├── __init__.py
│   ├── .gitignore
│   ├── behave.ini
│   ├── constants.py
│   ├── environment.py
│   ├── README.md
│   └── requirements.txt
```

## Best Practices

- Use `.feature` files for all test scenarios.
- For feature files related to back-end API, add a feature tag such as
  `@service.ai.gateway`.
- Keep step definitions reusable and modular. Move common steps into
  `common_api_steps.py`.
- Move helper methods, such as reading JSON files, into `helpers`.
- Organize test files by modules for middleware APIs and by services for backend
  APIs.
- In VS Code, install the Microsoft Python plugin for better code visibility.
  For Behave Gherkin files, use the same plugin used for Cypress Gherkin files.

## CI/CD Pipeline

The API test cases are executed in pipelines defined in
<https://github.com/Ailevate-LLC/platform/tree/main/resource-qa-common>.

## Document

The API Automation Testing strategy document is available at
<https://ailevate.atlassian.net/wiki/spaces/eng/pages/411303937/API+Automation+Testing+Strategy>.

## XRAY Integration (Planned)

Integration with XRAY in Jira is planned to upload API test results
automatically after execution.
