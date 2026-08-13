# DepSee Slackbot

A Slack application for displaying build deployment status across Ailevate environments, built with Slack's next-generation platform using Workflows and Custom Functions.

## 🚀 Overview

DepSee provides real-time visibility into build information across all Ailevate environments by querying Azure Storage Account Tables. The bot supports interactive commands and displays results as ephemeral messages (visible only to the requester).

### Key Features

- **Environment Overview**: View build information for all environments
- **Filtered Views**: Filter by specific environment (dev, qa, prod, etc.)
- **Ephemeral Messages**: Results visible only to the requester
- **Clickable Links**: PR, commit, and build links for easy navigation
- **Real-time Data**: Queries Azure Storage Account Tables on demand

## 🏗️ Architecture

### Technology Stack

- **Platform**: Slack's next-gen platform with Workflows + Custom Functions
- **Runtime**: Deno with Slack SDK
- **Language**: TypeScript (strict mode)
- **Storage**: Azure Storage Account Tables
- **Deployment**: Slack CLI + Azure DevOps CI/CD

## 🛠️ Prerequisites

### Development Environment

- **Deno**: Runtime for Slack SDK (v1.x or later)
- **Slack CLI**: For deployment and local development
- **Git**: Version control
- **Azure Access**: For Key Vault secrets (production only)

### Slack Workspace Setup

- Access to `ailevate.slack.com` workspace
- Slack workspace admin permissions for app installation
- Slack CLI configured with workspace credentials

## 📦 Getting Started

### 1. Install Dependencies

```bash
# Install Deno (if not already installed)
curl -fsSL https://deno.land/install.sh | sh

# Install Slack CLI (if not already installed)
curl -fsSL https://downloads.slack-edge.com/slack-cli/install.sh | bash

# Verify installations
deno --version
slack version
```

### 2. Slack CLI Authentication

```bash
# Login to Slack workspace
slack login

# Select ailevate workspace when prompted
```

### 3. Local Development Setup

#### Create `.env` File

Copy the template and fill in your values:

```bash
cd resource-sre/depsee/slackbot
cp .env.template .env
```

Edit `.env` with your Azure Storage Account credentials:

```env
STORAGE_ACCOUNT_NAME=lucsa
SAS_TOKEN_ENVIRONMENTS=sv=2021-06-08&ss=t&srt=sco&sp=rl&se=...
SAS_TOKEN_SERVICES=sv=2021-06-08&ss=t&srt=sco&sp=rl&se=...
SAS_TOKEN_BUILDS=sv=2021-06-08&ss=t&srt=sco&sp=rl&se=...
```

> **Note**: For production deployment, these values are automatically injected from Azure Key Vault.

### 4. Run Locally

```bash
# Start the Slack app locally
deno task start

# This will start a local development server
# Follow the prompts to test in your Slack workspace
```

## 🎯 Usage

### Slack Commands

Once deployed, you can use the following commands in Slack:

#### List All Builds

```
/depsee list
```

Displays build information for all environments and services.

#### Filter by Environment

```
/depsee list dev
/depsee list qa
/depsee list prod
```

Displays build information filtered by the specified environment.

### Example Output

```
================================================
🔍 BUILD DEPLOYMENT STATUS
================================================

🌐 Environment: Dev
  📦 Service: service-ai-gateway
      - PR: PR-456
      - Build: Build-12345
      - Commit: abc123...
  📦 Service: service-ai-data
      ⚠️ No build information available

🌐 Environment: QA
  📦 Service: service-ai-gateway
      - PR: PR-460
      - Build: Build-12350
      - Commit: def456...

================================================
```

All PR, commit, and build references are clickable links that navigate to:
- **PR**: GitHub Pull Request page
- **Commit**: GitHub commit page
- **Build**: Azure DevOps build results page

## 🧪 Testing

### Run All Tests

```bash
deno task test
```

### Run Tests with Coverage

```bash
deno task test:coverage
```

### Generate Coverage Report

```bash
deno task coverage
```

This generates an HTML coverage report in the `coverage/` directory.

### Code Quality Checks

```bash
# Check formatting
deno task fmt:check

# Run linter
deno task lint

# Type check
deno task check

# Run all CI checks
deno task ci
```

## 🚀 Deployment

### Automatic Deployment (Recommended)

The app is automatically deployed via Azure DevOps pipelines when changes are pushed to `main`.

#### CI Pipeline (`depsee.ci.yaml`)

Runs on PR creation:
- TypeScript compilation check
- Code formatting validation
- Linting
- Unit tests with coverage

#### CD Pipeline (`depsee.yaml`)

Runs on merge to `main`:
1. Fetches secrets from Azure Key Vault
2. Replaces tokens in configuration files
3. Installs Deno and Slack CLI
4. Runs pre-deployment tests
5. Deploys to Slack workspace

### Manual Deployment

For manual deployment (use with caution):

```bash
# Deploy to ailevate workspace
slack deploy --workspace ailevate
```

## 🔐 Environment Variables

### Local Development

| Variable | Description | Example |
|----------|-------------|---------|
| `STORAGE_ACCOUNT_NAME` | Azure Storage Account name | `lucsa` |
| `SAS_TOKEN_ENVIRONMENTS` | SAS token for Environments table | `sv=2021-06-08&ss=t...` |
| `SAS_TOKEN_SERVICES` | SAS token for Services table | `sv=2021-06-08&ss=t...` |
| `SAS_TOKEN_BUILDS` | SAS token for Builds table | `sv=2021-06-08&ss=t...` |

### Production (Azure Key Vault)

Secrets managed in `ailevate-sre-vault`:
- `depsee-storage-account-name`
- `depsee-sas-token-environments`
- `depsee-sas-token-services`
- `depsee-sas-token-builds`
- `depsee-slack-service-token`

