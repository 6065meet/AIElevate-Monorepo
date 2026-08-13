[![code style: biome](https://img.shields.io/badge/code_style-biome-60a5fa.svg?style=flat-square)](https://biomejs.dev)

# 🚀 End-to-End Test Automation – Cypress + Cucumber + TypeScript

This repository contains BDD-style end-to-end tests for Ailevate's platform using:
- **Cypress** for browser automation
- **Cucumber (Gherkin)** for feature-based scenarios
- **TypeScript** for type-safe step definitions
- **Page Object Model** for maintainable selectors and actions
- **Biome** for fast linting and formatting

---

## 📁 Folder Structure

```bash
resource-qa-e2e-test/
├── cypress/
│   ├── config/
│   │   ├── env.dev.ts
│   │   ├── env.stage.ts
│   │   ├── env.test.ts
│   │   └── index.ts
│   ├── e2e/
│   │   ├── features/
│   │   │   ├── LoginUIVerificationTests/
│   │   │   │   └── LoginPageVerificationUItests.feature
│   │   │   └── DashboardUIVerificationTests.feature
│   │   ├── steps/step-definitions/
│   │   │   ├── loginpageverificationUI/
│   │   │   │   └── LoginPageVerificationUItests.ts
│   │   ├── pages/
│   │   │   ├── dashboardpage.ts
│   │   │   └── loginpage.ts
│   ├── fixtures/
│   │   └── exampleData.json
│   ├── support/
│   │   ├── commands.ts
│   │   └── e2e.ts
├── cypress.config.ts
├── cucumber-preprocessor.config.js
├── init-tests.yaml
├── run-test.js
├── package.json
├── tsconfig.json
└── README.md
```

---

## 🧩 Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/Ailevate-LLC/platform.git
cd platform/resource-qa-e2e-test
```

### 2. Install Dependencies

```bash
npm install
```

---

## 🧪 Running Tests

### Run All Tests (Headless)

```bash
npm test
```

### Run Tests via Cypress GUI

```bash
npm run cypress:open
```

### Run Tagged Tests

```bash
npx cypress run --env tags="@regression"
```

### Run test in system
- npx cypress open
- Select the E2E Testing configured option
- Select browser and click on start E2E testing in ${browsername} option
- Click on spec file that you have to run and it will start run
---

## Run Tests in Local Stack (Headless)

1. Start the local stack server.
2. Navigate to the `resource-qa-automation-web` directory.
3. Install dependencies if not already installed:

```bash
npm install
````

### Run Tests

#### Sanity Tests

```bash
npx cypress run \
  --expose APP_URL=$(app_url),NAMESPACE=$(namespace),USER_ACCOUNT_DOMAIN=$(user_account_domain),CREATE_ORG_HOST='$(ehr_connection_host)',CREATE_ORG_PORT='$(ehr_connection_port)',CREATE_ORG_DATABASE='$(ehr_connection_database)',CREATE_ORG_USERNAME='$(ehr_connection_username)',CREATE_ORG_PASSWORD='$(ehr_connection_password)',SMB_CONNECTION_HOST='$(smb_connection_host)',SMB_CONNECTION_SHARE='$(smb_connection_share)',SMB_CONNECTION_USER='$(smb_connection_user)',SMB_CONNECTION_PASSWORD='$(smb_connection_password)',SMB_PORT='$(smb_connection_port)',build_id="$(Build.BuildId)" \
  --env TAGS='@sanity'
```

#### Stable Tests

```bash
npx cypress run \
  --expose APP_URL=$(app_url),NAMESPACE=$(namespace),TEST_EMAIL=$(automation_user),TEST_PASSWORD=$(automation_password),USER_ACCOUNT_DOMAIN=$(user_account_domain),CREATE_ORG_HOST='$(ehr_connection_host)',CREATE_ORG_PORT='$(ehr_connection_port)',CREATE_ORG_DATABASE='$(ehr_connection_database)',CREATE_ORG_USERNAME='$(ehr_connection_username)',CREATE_ORG_PASSWORD='$(ehr_connection_password)',SMB_CONNECTION_HOST='$(smb_connection_host)',SMB_CONNECTION_SHARE='$(smb_connection_share)',SMB_CONNECTION_USER='$(smb_connection_user)',SMB_CONNECTION_PASSWORD='$(smb_connection_password)',SMB_PORT='$(smb_connection_port)',build_id="$(Build.BuildId)" \
  --env TAGS='@stable'
```

#### Intensive Tests

```bash
npx cypress run \
  --expose APP_URL=$(app_url),NAMESPACE=$(namespace),USER_ACCOUNT_DOMAIN=$(user_account_domain),CREATE_ORG_HOST='$(ehr_connection_host)',CREATE_ORG_PORT='$(ehr_connection_port)',CREATE_ORG_DATABASE='$(ehr_connection_database)',CREATE_ORG_USERNAME='$(ehr_connection_username)',CREATE_ORG_PASSWORD='$(ehr_connection_password)',SMB_CONNECTION_HOST='$(smb_connection_host)',SMB_CONNECTION_SHARE='$(smb_connection_share)',SMB_CONNECTION_USER='$(smb_connection_user)',SMB_CONNECTION_PASSWORD='$(smb_connection_password)',SMB_PORT='$(smb_connection_port)',build_id="$(Build.BuildId)" \
  --env TAGS='@intensive'
```

#### Beta Tests

```bash
npx cypress run \
  --expose APP_URL=$(app_url),NAMESPACE=$(namespace),TEST_EMAIL=$(automation_user),TEST_PASSWORD=$(automation_password),TEST_SIGNUP_EMAIL=$(signup_disable_email),TEST_SIGNUP_PASSWORD=$(signup_disable_password),TEST_RESTRICTED_EMAIL=$(restricted_domain_user_email),TEST_RESTRICTED_PASSWORD=$(restricted_domain_user_password),USER_ACCOUNT_DOMAIN=$(user_account_domain),CREATE_ORG_HOST='$(ehr_connection_host)',CREATE_ORG_PORT='$(ehr_connection_port)',CREATE_ORG_DATABASE='$(ehr_connection_database)',CREATE_ORG_USERNAME='$(ehr_connection_username)',CREATE_ORG_PASSWORD='$(ehr_connection_password)',SMB_CONNECTION_HOST='$(smb_connection_host)',SMB_CONNECTION_SHARE='$(smb_connection_share)',SMB_CONNECTION_USER='$(smb_connection_user)',SMB_CONNECTION_PASSWORD='$(smb_connection_password)',SMB_PORT='$(smb_connection_port)',build_id="$(Build.BuildId)" \
  --env TAGS='@beta'
```

### Notes

* Replace all variable placeholders with actual values before running the commands.
* Example values:

  * `app_url='http://localhost:5173'`
  * `namespace='ai'`
  * `build_id='12345'` (any random 5-digit number)
  * `domain='ailevate.com'`
* Configuration values are available in the Azure Library:

  * `ailevate-dev-config` (used for the Dev tenant)
  * `ailevate-test-config` (used for the Test tenant)

```
```

## 🧹 Code Quality & Formatting

### Format Code with Biome

Biome is a fast, all-in-one toolchain for formatting and linting. It's configured to format code at 100 characters per line.

**Format all files:**

```bash
npm run format:code
```

**Lint and fix issues automatically:**

```bash
npm run lint:code
```

### Using Biome with VS Code

**Strongly recommended:** Install the [Biome VS Code extension](https://marketplace.visualstudio.com/items?itemName=biomejs.biome) for automatic formatting on save.

1. Install the extension: `biomejs.biome`
2. Add to your VS Code settings (`.vscode/settings.json`):

```json
{
  "editor.defaultFormatter": "biomejs.biome",
  "editor.formatOnSave": true,
  "[typescript]": {
    "editor.defaultFormatter": "biomejs.biome"
  }
}
```

### TypeScript - Type Check Only

```bash
npm run check:code
```

---

## 📝 Writing Gherkin Feature Files

### VS Code Extension (Strongly Recommended)

Install the [Cucumber (Gherkin) extension](https://marketplace.visualstudio.com/items?itemName=CucumberOpen.cucumber-official) for autocomplete, syntax highlighting, and step navigation.

1. Install the extension: `CucumberOpen.cucumber-official`
2. The extension will automatically detect step definitions in `cypress/e2e/steps/stepDefinitions/**/*.ts`
3. Features:
   - **Autocomplete** for existing step definitions
   - **Go to Definition** (Ctrl/Cmd+Click on steps)
   - **Syntax highlighting** for `.feature` files
   - **Step validation** to ensure steps match definitions

### Locators
- All locators are defined inside the page objects located in `cypress/e2e/pages/`.
- We use CSS selectors for element identification. Refer to the [Cypress Best Practices Guide](https://docs.cypress.io/app/core-concepts/best-practices) for writing resilient selectors.
- To update a locator, modify the selector defined in the class constructor (e.g., `this.authenticationLink = 'a[href="/config/microsoft"]';`).

---

## 🧠 Notes

- Feature files are located in `cypress/e2e/features/`
- Step definitions are in `cypress/e2e/steps/step-definitions/`
- Page Object files are under `cypress/e2e/pages/`
- Test data resides in `cypress/fixtures/`
- Environment configs are in `cypress/config/`

---

## 📈 XRAY Integration (Planned)

Test result integration with XRAY and Jira is planned. This includes:
- JSON config for test result mapping
- Automated result uploads post-execution

---

## ✅ Best Practices

- Use `.feature` files for all test scenarios
- Keep step definitions reusable and modular
- Organize test files by domain or module
- Use Page Object Model for selector and action abstraction

---

## 🚦 CI/CD Pipeline

The UI test-cases are executed in pipeline(s) defined in - https://github.com/Ailevate-LLC/platform/tree/main/resource-qa-common

---

## 📬 Contact

Repo Developer: shreyans.shah.ext@ailevate.com

For issues, suggestions, or questions, please reach out via:
- **Slack**: [#team-qa-automation](slack://channel?team=T01&id=team-qa-automation) channel
- **Internal Board**: Raise a ticket for tracking

---
