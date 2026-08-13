# Virgo API Service

> **Business logic and authentication layer for the Virgo application**

---

## 🚀 Overview

The Virgo API Service is a FastAPI-based microservice that provides:

- **Authentication**: OpenID Connect (EntraID) with full token exchange and JWT validation, plus API key authentication
- **Session Management**: File-based session storage for web authentication
- **Business Logic Layer**: Orchestrates operations between frontend and data layer
- **User Management**: CRUD operations for users, teams, and roles
- **Customer Management**: Enterprise and contact management
- **Tenant Management**: Multi-tenant provisioning with automated SRE notifications
- **Observability**: OpenTelemetry tracing and Prometheus metrics
- **Email Notifications**: SendGrid integration with Jinja2 HTML templates
- **Slack Notifications**: Slack Bot integration for BTG request lifecycle events (submitted, approved, declined, expired)

---

## 📋 Prerequisites

- **Python 3.11+**
- **Poetry 1.7+**
- **Service-sre-virgo-data** running (backend data service)
- **Docker & Docker Compose** (optional, for local development)
- **Microsoft Entra ID** tenant (for OpenID authentication)
- **SendGrid API key** (for email notifications)
- **Slack Bot token** (optional, for BTG lifecycle notifications)

---

## 🛠️ Installation

### 1. Navigate to Service Directory

```bash
cd platform/service-sre-virgo-api
```

### 2. Install Dependencies

```bash
poetry install
```

### 3. Configure Environment Variables

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` with your configuration (see Configuration section below).

### 4. Generate Pydantic Models

**Note:** Models are typically already available from the `pydantic_generated_models`  library package. You only need to regenerate if schemas have changed.

**To regenerate models:**

```bash
poetry run generate-pydantic-models
```

---

## 🚦 Running the Service

### Development Mode

```bash
poetry run uvicorn app.main:app --reload --host 0.0.0.0 --port 8080
```

The service will be available at: `http://localhost:8080`

### Production Mode

```bash
poetry run uvicorn app.main:app --host 0.0.0.0 --port 8080 --workers 4
```

---

## 🧪 Running Tests

### Run all tests

```bash
poetry run pytest
```

### Run with coverage

```bash
poetry run pytest --cov=app --cov-report=html --cov-report=term
```

## Code Quality

```bash
# Linting
poetry run ruff check app/

# Auto-fix linting issues
poetry run ruff check --fix app/

# Format code
poetry run ruff format app/

# Type checking (if configured)
poetry run mypy app/
```

## Adding New Endpoints

1. Create endpoint module in `app/api/v1/endpoints/your_endpoint.py`
2. Define FastAPI router and endpoint functions
3. Include router in `app/main.py`:
   ```python
   from app.api.v1.endpoints import your_endpoint
   app.include_router(your_endpoint.router, prefix="/api/v1")
   ```
4. Add tests in `tests/test_your_endpoint.py`
5. Update this README with API documentation

---

## 🔐 Authentication

### OpenID Connect (Web Application)

**Implementation Details:**
- Uses Microsoft Entra ID OAuth 2.0 / OpenID Connect
- Authorization code flow with PKCE
- Full token exchange with JWT validation
- Validates issuer, audience, and token claims
- Extracts user email and profile information
- Creates secure session with httponly cookies

**Authentication Flow:**
1. User clicks login - redirected to Entra ID
2. User authenticates with Microsoft credentials
3. Authorization code returned to callback endpoint
4. Service exchanges code for `id_token` and `access_token`
5. JWT claims validated (issuer, audience, expiration)
6. User email extracted from token
7. Session created and cookie set
8. User redirected to frontend application

### API Key Authentication (Programmatic Access)

Include the `X-API-Key` header in all API requests:

```bash
curl http://localhost:8080/api/v1/users \
  -H "X-API-Key: your-api-key"
```

**Public Endpoints** (no authentication required):
- `GET /health`
- `GET /health/detailed`
- `GET /metrics`
- `GET /docs`
- `GET /redoc`
- `GET /openapi.json`

---

## 🔧 Configuration

### Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `SERVICE_NAME` | Service identifier | ❌ | `service-sre-virgo-api` |
| `ENVIRONMENT` | Deployment environment | ❌ | `local` |
| `LOG_LEVEL` | Logging level (DEBUG, INFO, WARNING, ERROR) | ❌ | `INFO` |
| `VIRGO_DATA_BASE_URL` | Base URL for virgo-data service | ✅ | - |
| `ENTRA_TENANT_ID` | Microsoft Entra ID tenant ID (GUID) | ✅ | - |
| `ENTRA_CLIENT_ID` | Entra ID application client ID | ✅ | - |
| `ENTRA_CLIENT_SECRET` | Entra ID client secret | ✅ | - |
| `ENTRA_REDIRECT_URL` | OAuth callback URL (http://localhost:8080/auth/callback) | ✅ | - |
| `ENTRA_ALLOW_HTTP_REDIRECT` | Allow HTTP for redirects (dev only) | ❌ | `false` |
| `CLIENT_WEBAPP_REDIRECT_URL` | Frontend redirect after login | ✅ | - |
| `SESSION_DIR` | Directory for session files | ❌ | `./sessions` |
| `SESSION_MAX_AGE` | Session lifetime in seconds | ❌ | `86400` (24 hours) |
| `SENDGRID_API_KEY` | SendGrid API key for email notifications | ✅ | - |
| `SRE_EMAIL` | SRE notification email address | ❌ | `eng-sre@ailevate.com` |
| `SLACK_BOT_TOKEN` | Slack Bot token (`xoxb-...`) for sending DM notifications | ❌ | - |
| `SLACK_ENABLED` | Enable Slack notifications globally | ❌ | `false` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | OpenTelemetry collector endpoint | ❌ | - |

---

## 🔔 Slack Notifications

The service sends direct messages (DMs) to users via a Slack Bot for key BTG (Break The Glass) request lifecycle events. Notifications are delivered using Slack Block Kit for rich formatting with contextual action buttons.

### Setup

#### 1. Create a Slack App

1. Go to [https://api.slack.com/apps](https://api.slack.com/apps) and click **Create New App → From scratch**.
2. Give it a name (e.g. `Virgo Notifications`) and select your Slack workspace.

#### 2. Configure Bot OAuth Scopes

Navigate to **OAuth & Permissions → Scopes → Bot Token Scopes** and add:

| Scope | Purpose |
|-------|---------|
| `chat:write` | Send direct messages to users |
| `users:read.email` | Resolve Slack user IDs from email addresses |
| `users:read` | Required alongside `users:read.email` |

#### 3. Install the App to Your Workspace

1. Go to **OAuth & Permissions** and click **Install to Workspace**.
2. Authorize the requested scopes.
3. Copy the **Bot User OAuth Token** — it starts with `xoxb-`.

#### 4. Configure Environment Variables

Add the following to your `.env` file:

```bash
SLACK_BOT_TOKEN=xoxb-your-bot-token-here
SLACK_ENABLED=true
```

> **Note:** `SLACK_ENABLED` defaults to `false`. Slack notifications are silently skipped when disabled, so the service starts cleanly in environments without Slack configured.

### Notification Events

Slack DMs are sent to the relevant parties when the following BTG events occur:

| Event | Recipient(s) | Trigger |
|-------|--------------|---------|
| **BTG Request Submitted** | All assigned managers | New BTG access request created |
| **BTG Request Approved** | Requester | Manager approves the request |
| **BTG Request Declined** | Requester | Manager declines the request |
| **BTG Request Expired** | Requester | Request pending for more than 24 hours (background job) |
| **BTG Access Auto-Expired** | Requester | Approved access duration has elapsed (background job) |
| **BTG SRE Provisioning Failed** | Requester + all managers | SRE API call fails during state transition |

All messages include a direct link back to the relevant page in the Virgo web app (using `CLIENT_WEBAPP_REDIRECT_URL`).

### User Resolution

The service resolves Slack user IDs from the email addresses stored in Virgo by calling the Slack `users.lookupByEmail` API. If a user's email is not found in the workspace, the notification for that user is skipped and the failure is logged — other recipients are still notified.

### Disabling Slack

Set `SLACK_ENABLED=false` (or omit the variable entirely) to disable all Slack notifications. The service will start and operate normally without any Slack configuration present.

---

## 🐳 Docker

### Build Image

From the repository root:

```bash
docker build -t service-sre-virgo-api:latest \
  -f service-sre-virgo-api/Dockerfile \
  .
```

### Run Container

```bash
docker run -d \
  -p 8080:8080 \
  --env-file service-sre-virgo-api/.env \
  --name virgo-api \
  service-sre-virgo-api:latest
```

---

## 📚 Architecture

```
┌─────────────────────────────┐
│   Web Frontend (React)      │
│   service-ux-client-webapp  │
└───────────┬─────────────────┘
            │ (OpenID + Session Cookie)
            │
┌───────────▼─────────────────────────────┐
│   service-sre-virgo-api (FastAPI)       │
│   ┌─────────────────────────────────┐   │
│   │  • OpenID Connect (Entra ID)    │   │
│   │  • JWT Validation               │   │
│   │  • Session Management           │   │
│   │  • Business Logic               │   │
│   │  • Email Notifications          │   │
│   └─────────────────────────────────┘   │
└───────────┬─────────────────────────────┘
            │ (HTTP + API Key)
            │
┌───────────▼─────────────────────────────┐
│   service-sre-virgo-data (FastAPI)      │
│   ┌─────────────────────────────────┐   │
│   │  • PostgreSQL CRUD Operations   │   │
│   │  • Data Validation              │   │
│   │  • SQLAlchemy Models            │   │
│   └─────────────────────────────────┘   │
└───────────┬─────────────────────────────┘
            │
┌───────────▼─────────────────┐
│   PostgreSQL Database        │
│   • Users, Teams, Roles      │
│   • Customers, Tenants       │
└──────────────────────────────┘
```

**Design Principles:**
- **Separation of concerns:** API layer separate from data layer
- **Stateless API:** Sessions stored in files, can be moved to Redis
- **Token-based auth:** OpenID Connect with JWT for web, API keys for services
- **Observability first:** Tracing and metrics built-in
- **Template-based emails:** HTML templates separate from business logic
