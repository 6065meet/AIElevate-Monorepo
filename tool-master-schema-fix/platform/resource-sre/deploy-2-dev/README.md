# Deploy2Dev Slack Application

> **⚠️ Deprecated — prefer the Virgo Deploy2Dev tool.**
>
> A first-class Deploy2Dev experience now ships inside the Virgo web console
> (`Tenants → <tenant> → Tools → Deploy2Dev`, available on `ailevate-dev`
> tenants). It supports multi-service deployments with automatic rollback on
> partial failure, a per-service timeline UI, and the same Logic App backend.
>
> This Slack app remains operational but will not receive new features. New
> work should target `service-sre-virgo-api` / `service-sre-virgo-web`.

A Slack application for deploying services to the development cluster, built with Slack's next-generation platform using Workflows and Custom Functions.

## 🚀 Overview

This Slack app replaces the Microsoft Teams version of Deploy2Dev, providing the same functionality through Slack's interface:

- **Service Selection**: Choose from available services for deployment
- **PR Selection**: Select from available PR numbers or branches
- **Deployment Trigger**: Send deployment requests to Azure Logic App
- **Status Feedback**: Real-time deployment status updates
- **User Tracking**: Track who initiated deployments

## 🏗️ Architecture

### Technology Stack

- **Platform**: Slack's next-gen platform with Workflows + Custom Functions
- **Runtime**: Deno with Slack SDK
- **Language**: TypeScript
- **Deployment**: Slack CLI (`slack deploy`)

### Project Structure

```
resource-sre/deploy-2-dev
├── deno.json                    # Deno configuration and tasks
├── manifest.json                # Slack app manifest (JSON format)
├── slack.json                   # Slack CLI configuration
├── .env.template                # Environment variables template
├── README.md                    # This file
├── deploy-2-dev.ci.yaml         # CI configuration
├── deploy-2-dev.yaml            # AZDO deployment pipeline
├── assets/                      # App assets (icon, etc.)
├── src/
│   ├── functions/               # Slack custom functions
│   │   ├── deploy_service.ts    # Main deployment function
│   │   ├── list_services.ts     # Service listing function
│   │   └── list_prs.ts          # PR listing function
│   ├── workflows/               # Slack workflows
│   │   └── deploy_workflow.ts   # Main deployment workflow
│   ├── utils/                   # Utility functions
│   │   ├── api_client.ts        # Logic App API client
│   │   └── services.ts          # Services data management
│   ├── types/                   # TypeScript type definitions
│   │   └── index.ts
│   └── services.json            # Available services list
└── tests/                       # Unit tests (>80% coverage)
    ├── functions/
    ├── workflows/
    └── utils/
```

## 🛠️ Prerequisites

### Development Environment

- **Deno**: Runtime for Slack SDK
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
# Install Deno
curl -fsSL https://deno.land/install.sh | sh

# Install Slack CLI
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

For local development, create a `.env` file with required environment variables:

```bash
# Create .env file for local development
cat > .env << EOF
# Logic App endpoint for deployments
LOGIC_APP_URL=your_logic_app_url_here

# GitHub Personal Access Token (repo scope)
GITHUB_TOKEN_PLATFORM_REPO=your_github_token_here

# Azure DevOps Personal Access Token (Build: Read, Code: Read)
AZDO_PAT=your_azdo_pat_here

# Azure DevOps Organization (optional, defaults to 'ailevate')
AZDO_ORG=ailevate

# Azure DevOps Project (optional, defaults to 'Platform')
AZDO_PROJECT=Platform
EOF
```

### 4. Development Commands

```bash
# Navigate to project directory
cd resource-sre/deploy-2-dev

# Run tests (utility functions only - fast)
deno task test

# Run all tests including Slack SDK dependent tests (requires cached modules)
deno task test:all

# Cache Slack SDK modules (run this first if test:all fails)
deno task cache

# Run tests with coverage
deno task test:coverage

# Code formatting
deno task fmt

# Linting
deno task lint

# Type checking
deno task check

# Start local development (uses .env file if present)
slack run
```

## 🚀 Deployment

### Prerequisites

- **Deno**: JavaScript/TypeScript runtime
- **Slack CLI**: For deployment to Slack workspace
- **Azure Access**: For Key Vault secrets (production deployment)

### Install Prerequisites

```bash
# Install Deno
curl -fsSL https://deno.land/install.sh | sh

# Install Slack CLI
curl -fsSL https://downloads.slack-edge.com/slack-cli/install.sh | bash

# Verify installations
deno --version
slack version
```

### Slack CLI Authentication

```bash
# Login to Slack workspace
slack login

# Select ailevate workspace when prompted
```

### Deployment Methods

#### 1. Automatic Deployment (Production)

The application is automatically deployed via Azure DevOps pipeline when changes are merged to `main`:

1. **Trigger**: Push to `main` branch with changes in `resource-sre/deploy-2-dev`
2. **Process**:
   - Installs Deno and Slack CLI
   - Replaces token placeholders with actual URLs from Azure Key Vault
   - Runs tests and quality checks
   - Deploys to `ailevate.slack.com` using `slack deploy`
3. **Pipeline**: `deploy-2-dev.yaml`

#### 2. Manual Deployment (Development)

For development and testing:

```bash
# Navigate to project directory
cd resource-sre/deploy-2-dev

# Ensure you're authenticated with Slack CLI
slack auth list

# Run quality checks (recommended)
deno task fmt
deno task lint
deno task check
deno task test

# Deploy to Slack workspace
slack deploy --workspace ailevate
```

#### 3. Local Development

```bash
# Start local development server
deno task start

# This will:
# - Start a local Slack app instance
# - Enable hot reloading for development
# - Provide local testing capabilities
```

### Environment Configuration

#### Development Environment

For local development, the app uses placeholder URLs that will be replaced during deployment.

#### Production Environment

The deployment pipeline automatically configures:

- `LOGIC_APP_URL`: Fetched from Azure Key Vault (`deploy2dev-logic-app-url`)
- `GITHUB_TOKEN_PLATFORM_REPO`: Fetched from Azure Key Vault (`deploy2dev-github-token-platform-repo`)
- Slack tokens: Managed by Slack CLI during deployment

### Deployment Verification

After deployment, verify the app is working:

1. **Check Deployment Status**:
   ```bash
   slack activity
   ```

2. **Test in Slack**:
   - Open Slack workspace (`ailevate.slack.com`)
   - Find "Deploy2Dev" app in the apps section
   - Test the deployment workflow

3. **Monitor Logs**:
   ```bash
   # View app activity
   slack activity

   # List deployed functions
   slack function list
   ```

### Troubleshooting Deployment

#### Common Issues

1. **Authentication Failed**
   ```bash
   # Re-authenticate with Slack
   slack login
   ```

2. **Deployment Permission Denied**
   - Ensure you have admin permissions in the Slack workspace
   - Verify workspace is correctly selected

3. **Function Registration Failed**
   - Check TypeScript compilation: `deno task check`
   - Validate manifest: `slack manifest validate`

4. **Token Replacement Failed** (Production)
   - Verify Azure Key Vault access
   - Check secret names match pipeline configuration

#### Debug Commands

```bash
# Check authentication status
slack auth list

# Validate app manifest
slack manifest validate

# View function details
slack function info <function-callback-id>

# Check TypeScript compilation
deno task check
```

## 🧪 Testing

### Running Tests

```bash
# Run all tests
deno task test

# Run tests with coverage
deno task test:coverage

# Generate HTML coverage report
deno task coverage
```

### Test Coverage

The project maintains **>80% test coverage** as required. Coverage includes:

- ✅ API Client utility functions
- ✅ Services manager functions
- ✅ Custom Slack functions
- ✅ Error handling scenarios
- ✅ Timeout scenarios

### Test Structure

```
tests/
├── utils/
│   ├── api_client_test.ts       # API client tests
│   └── services_test.ts         # Services manager tests
├── functions/
│   ├── deploy_service_test.ts   # Deploy function tests
│   ├── list_services_test.ts    # List services tests
│   └── list_prs_test.ts         # List PRs tests
└── workflows/
    └── deploy_workflow_test.ts  # Workflow tests
```

## 📋 Usage

### In Slack

1. **Find the App**: Look for "Deploy2Dev" in your Slack workspace
2. **Start Workflow**: Use the slash command `/deploy` or mention the app
3. **Select Service**: Choose from the dropdown of available services
4. **Select PR/Branch**: Choose the PR number or branch to deploy
5. **Deploy**: Click "Deploy" to trigger the deployment
6. **Monitor**: Receive status updates in the channel

### Available Services

The app supports deployment of the following services:

- `service-ai-data`
- `service-ai-gateway`
- `service-ai-llm`
- `service-ai-executor`
- `service-ai-claim`
- `service-ai-mcp-server`
- `service-ai-mcp-tools-manager`
- `service-ai-connection-manager`
- `service-ai-feature-flag`
- `service-ai-relational-data`
- `service-ai-workflow`
- `service-ux-client-webapp`
- `service-ux-api-webapp`
- `service-ux-report-generator`

## 🔧 Configuration

### Environment Variables

| Variable                         | Description                                    | Source          | Required |
| -------------------------------- | ---------------------------------------------- | --------------- | -------- |
| `LOGIC_APP_URL`                 | Azure Logic App endpoint for deployments      | Azure Key Vault | Yes      |
| `GITHUB_TOKEN_PLATFORM_REPO`   | GitHub token for accessing platform repo PRs  | Azure Key Vault | Yes      |
| `AZDO_PAT`                      | Azure DevOps Personal Access Token            | Azure Key Vault | Yes      |
| `AZDO_ORG`                      | Azure DevOps Organization name                | Azure Key Vault | No       |
| `AZDO_PROJECT`                  | Azure DevOps Project name                     | Azure Key Vault | No       |
| `SLACK_SIGNING_SECRET`          | Slack request verification secret             | Slack CLI       | Yes      |

### GitHub API Integration

The application integrates with GitHub's REST API to fetch open pull requests from the `Ailevate-LLC/platform` repository:

- **Authentication**: Uses personal access token (`GITHUB_TOKEN_PLATFORM_REPO`)
- **Rate Limiting**: 5-second timeout for API requests
- **Fallback**: Returns `["main"]` if GitHub API is unavailable
- **Permissions**: Token needs `repo` scope for private repository access
- **API Endpoint**: `https://api.github.com/repos/Ailevate-LLC/platform/pulls?state=open`

#### GitHub Token Setup

1. Create a GitHub Personal Access Token with `repo` scope
2. Store as `GITHUB_TOKEN_PLATFORM_REPO` in Azure Key Vault
3. Ensure token has access to the `Ailevate-LLC/platform` repository

### Azure DevOps API Integration

The application integrates with Azure DevOps REST API to track build information and associate deployments with specific builds:

- **Authentication**: Uses Personal Access Token (`AZDO_PAT`)
- **Organization**: Configurable via `AZDO_ORG` (defaults to `ailevate`)
- **Project**: Configurable via `AZDO_PROJECT` (defaults to `Platform`)
- **Rate Limiting**: 5-second timeout for API requests
- **Build Tracking**: Retrieves latest successful build ID and commit SHA for deployments
- **Fallback**: Uses default values (`buildId=1`, `commitSha=1`) if build info unavailable

#### Azure DevOps Integration Flow

1. **Pipeline Lookup**: Service name maps to Azure DevOps pipeline definition
   - API: `GET https://dev.azure.com/{org}/{project}/_apis/build/definitions?name={serviceName}&api-version=7.0`
   
2. **Build Retrieval**: Fetches latest successful build for the PR or main branch
   - For main: `sourceBranch=refs/heads/main`
   - For PRs: `sourceBranch=refs/pull/{prNumber}/merge`
   - API: `GET https://dev.azure.com/{org}/{project}/_apis/build/builds?definitions={pipelineId}&branchName={sourceBranch}&statusFilter=completed&resultFilter=succeeded&$top=1&api-version=7.0`

3. **Deployment Payload Enhancement**: Adds `buildId` and `commitSha` to deployment payload

#### Azure DevOps PAT Setup

1. Create an Azure DevOps Personal Access Token with the following scopes:
   - **Build**: Read
   - **Code**: Read (for source version access)
2. Store as `AZDO_PAT` in Azure Key Vault
3. Optionally configure `AZDO_ORG` and `AZDO_PROJECT` if using non-default values

### Integration Points

- **Logic App**: Uses the same Azure Logic App as the Teams version
- **Payload Format**: Enhanced payload structure with build tracking:
  ```json
  {
    "service": "service-name",
    "prNumber": "123",
    "who": "user@example.com",
    "buildId": "20231215.1",
    "commitSha": "abc123def456"
  }
  ```
  - `buildId` and `commitSha` are optional; default to `"1"` if Azure DevOps integration unavailable
- **User Tracking**: Uses Slack user email for the `who` field
- **Build Tracking**: Automatically retrieves latest successful build information from Azure DevOps

## 🐛 Troubleshooting

### Common Issues

1. **Deployment Fails**
   - Check Azure Key Vault access for secret retrieval
   - Verify Slack CLI authentication: `slack auth list`
   - Ensure workspace permissions for app deployment

2. **Function Timeout**
   - Logic App may be unreachable
   - Check network connectivity from Slack's servers
   - Verify Logic App URL in Azure Key Vault

3. **PR List Empty**
   - GitHub API may be unavailable or rate limited
   - App falls back to "main" branch option
   - Check GITHUB_TOKEN_PLATFORM_REPO configuration
   - Verify token has access to Ailevate-LLC/platform repository

4. **Tests Failing**
   - Ensure Deno is properly installed
   - Check test environment variables
   - Run `deno task check` for TypeScript errors

### Debug Commands

```bash
# Check Slack CLI status
slack auth list

# Validate app manifest
slack manifest validate

# Check Deno environment
deno info

# Test specific function locally
deno test tests/utils/api_client_test.ts --allow-all
```

## 📞 Support

- **Documentation**: [Deploy 2 Dev Platform](https://ailevate.atlassian.net/wiki/spaces/eng/pages/204701698/Deploy+2+Dev+Platform)
- **Issues**: Create issue in project repository
- **Slack**: #engineering channel in ailevate.slack.com

## 📄 License

Internal use only - Ailevate LLC
