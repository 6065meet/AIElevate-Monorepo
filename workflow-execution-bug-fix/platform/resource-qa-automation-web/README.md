[![code style: prettier](https://img.shields.io/badge/code_style-prettier-ff69b4.svg?style=flat-square)](https://github.com/prettier/prettier)

# 🚀 End-to-End Test Automation – Cypress + Cucumber + TypeScript

This repository contains BDD-style end-to-end tests for Ailevate’s platform using:
- **Cypress** for browser automation
- **Cucumber (Gherkin)** for feature-based scenarios
- **TypeScript** for type-safe step definitions
- **Page Object Model** for maintainable selectors and actions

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

## 🧹 Code Quality

### Run All Lint and Type Checks

```bash
npm run lint
```

### ESLint - Find Problems

```bash
npm run lint:eslint
```

### ESLint - Fix Automatically

```bash
npm run lint:eslint:fix
```

### TypeScript - Type Check Only

```bash
npm run lint:tsc
```
### Locators-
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

For issues or suggestions, please reach out to the QA team or raise a ticket in the internal board.