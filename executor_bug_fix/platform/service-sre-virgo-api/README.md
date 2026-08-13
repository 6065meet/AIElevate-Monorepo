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

---

## 📋 Prerequisites

- **Python 3.11+**
- **Poetry 1.7+**
- **Service-sre-virgo-data** running (backend data service)
- **Docker & Docker Compose** (optional, for local development)
- **Microsoft Entra ID** tenant (for OpenID authentication)
- **SendGrid API key** (for email notifications)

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
| `ENVIRONMENT` | Deployment environment | ❌ | `development` |
| `LOG_LEVEL` | Logging level (DEBUG, INFO, WARNING, ERROR) | ❌ | `INFO` |
| `VIRGO_DATA_BASE_URL` | Base URL for virgo-data service | ✅ | - |
| `VIRGO_DATA_API_KEY` | API key for virgo-data service | ✅ | - |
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
| `OTEL_EXPORTER_OTLP_ENDPOINT` | OpenTelemetry collector endpoint | ❌ | - |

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
