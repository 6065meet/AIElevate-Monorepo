
## 🚀 API Tests Automation
Automated API test-suite for Ailevate’s platform using:
- **Python** for API tests automation
- **Behave (Gherkin)** for feature-based scenarios

---

## 📁 Folder Structure

```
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

---

## 🧩 Getting Started

### Prerequisites:

   * Python 3.11+
   * pip3

### 1. Clone the Repository:

```bash
git clone https://github.com/Ailevate-LLC/platform.git
cd platform/resource-qa-automation-api
```

### 2. Install virtual environment:
For Linux/Mac:
   ```bash
   python3 -m pip3 install virtualenv
   ```
For Windows:
   ```bash
   python -m pip install virtualenv
   ```

### 3. Create virtual environment:
   ```bash
   virtualenv .venv
   ```

### 4. Activate virtual environment:
For Linux/Mac:
   ```bash
   source .venv/bin/activate
   ```
For Windows:
   ```bash
   .venv\Scripts\activate
   ```

### 5. Install dependencies:
   ```bash
   pip3 install -r requirements.txt
   ```

### 6. Install playwright:
   ```bash
   playwright install
   ```

### 7. Run the tests:
* Prerequisites:
   1. A user account with Administrator must exist in the tenant. Provide its credentials using user_email and user_password when running the behave command.
   2. A non-admin user account with a restricted domain (e.g., ailevate0staging.onmicrosoft.com) must exist in the tenant. Provide its credentials using restricted_domain_user_email and restricted_domain_user_password when running the behave command.
   3. At least two claims must exist within a date range of 30 days from the first claim found, as returned by the POST /kpi/{KPI} endpoint.
   4. Credentials must be available for the SQL and SMB EHR connections, which should be supplied as parameters when running the behave command.

* To run all API tests, execute this command:
   ```bash
   behave -D user_email="<user_account_email_address>" -D user_password="<user_account_password>" -D ehr_connection_password="<ehr_connection_password>" -D smb_connection_password="<smb_connection_password>" -D restricted_domain_user_email="<restricted_domain_user_email>" -D restricted_domain_user_password="<restricted_domain_user_password>"
   ```
 * Please note that, user_email and user_password are mandatory parameters. And, ehr_connection_password, smb_connection_password, restricted_domain_user_email, restricted_domain_user_password are required only for the test-cases where these are being used. 
 * The ehr_connection_password depicts password of an EHR connection for the supplied environment/tenant. 
 * restricted_domain_user_email and restricted_domain_user_password depict email address and password of a Microsoft user account which has ailevate0staging.onmicrosoft.com domain. And the role of this account should not be Administrator.
 * By default, the API test-suite will run for the Test environment. 
   But, to run the test for staging or dev environment, supply either "staging" or "dev" in -D environment=<environment_type> respectively.
 * To run tests of a specific feature file only, execute this command:
    ```bash
   behave -D user_email="<user_account_email_address>" -D user_password="<user_account_password>" -D ehr_connection_password="<ehr_connection_password>" -D smb_connection_password="<smb_connection_password>" -D restricted_domain_user_email="<restricted_domain_user_email>" -D restricted_domain_user_password="<restricted_domain_user_password>" --include <feature_file_name>.feature
   ```
      * The feature_file_name depicts name of the feature file in features directory.
---

## ✅ Best Practices

- Use `.feature` files for all test scenarios.
- For feature files related to back-end API, add a feature tag e.g. @service.ai.gateway
- Keep step definitions reusable and modular, move common steps in common_api_steps.py file.
- Move helper methods like (e.g.read JSON file) in helpers.
- Organize test files by modules for middleware APIs, and by services for backend APIs.
- In VS code, install Python by Microsoft plugin for better code visibility. (For Behave Gherkins, leverage the same plugin which is used for Cypress Gherkins.)

---

## 🚦 CI/CD Pipeline

The API test-cases are executed in pipeline(s) defined in - https://github.com/Ailevate-LLC/platform/tree/main/resource-qa-common 

---

## 📄 Document

The API Automation Testing strategy document is available at - https://ailevate.atlassian.net/wiki/spaces/eng/pages/411303937/API+Automation+Testing+Strategy 

---

## 📈 XRAY Integration (Planned)

Integration with XRAY in Jira is planned, to upload the API test-results automatically post-execution.
