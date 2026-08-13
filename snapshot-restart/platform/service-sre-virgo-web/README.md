# Virgo Web Application

> **Modern React-based admin interface for the Virgo platform**

---

## 🚀 Overview

The Virgo Web Application is a modern, responsive web interface built with React, Refine.dev, and shadcn/ui. It provides a comprehensive admin dashboard for managing users, teams, tenants, and customers within the Virgo platform.

**Key Features:**

- **Secure Authentication**: Backend-driven OAuth 2.0 authentication flow
- **Role-Based Access Control**: Multi-tenant user and permission management
- **Modern UI**: Built with Refine.dev framework and shadcn/ui components
- **Responsive Design**: Mobile-first design with Tailwind CSS
- **Real-time Data**: RESTful API integration with the Virgo API backend
- **Type-Safe**: Full TypeScript implementation
- **Fast Development**: Vite-powered hot module replacement

---

## 📋 Prerequisites

- **Node.js 18+** or **Node.js 20+** (recommended)
- **npm 9+** or **pnpm 8+**
- **service-sre-virgo-api** running (backend API service)

---

## 🛠️ Installation

### 1. Navigate to Service Directory

```bash
cd platform/service-sre-virgo-web
```

### 2. Install Dependencies

Using npm:

```bash
npm install
```

Using pnpm:

```bash
pnpm install
```

### 3. Configure Environment Variables

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# API Configuration
VITE_API_URL=http://localhost:8080
```

See the **Configuration** section below for detailed environment variable descriptions.

---

## 🚦 Running the Application

### Development Mode

Start the development server with hot module replacement:

```bash
npm run dev
```

The application will be available at: `http://localhost:5173`

### Building for Production

Create an optimized production build:

```bash
npm run build
```

The build output will be in the `dist/` directory.

### Running Production Build

Serve the production build locally:

```bash
npm run start
```

### Docker Build

Build the Docker image from the repository root:

```bash
docker build -t service-sre-virgo-web:local -f service-sre-virgo-web/Dockerfile service-sre-virgo-web
```

Run the Docker container:

```bash
docker run -p 3000:3000 service-sre-virgo-web:local
```

The application will be available at: `http://localhost:3000`

---

## 🔐 Authentication

### Backend OAuth Flow

The application uses a **backend-driven OAuth 2.0 authentication flow** with Microsoft Entra ID for secure authentication.

**Authentication Flow:**

1. User clicks "Sign in with Microsoft" on login page
2. Frontend redirects user to backend API (`/auth/login`)
3. Backend handles OAuth flow with Microsoft Entra ID (including PKCE)
4. After successful authentication, backend sets session cookie
5. Backend redirects user back to frontend dashboard
6. Frontend validates session via backend API (`/auth/me`)

**Key Benefits:**

- **Secure**: All OAuth credentials and tokens handled by backend
- **Simple**: Frontend only needs to redirect to backend
- **Session-based**: HttpOnly cookies prevent XSS attacks

**Configuration:**

- Authentication is configured on the backend (service-sre-virgo-api)
- Frontend only needs `VITE_API_URL` to connect to backend
- See backend documentation for OAuth setup details

---

## 🔧 Configuration

### Environment Variables

All environment variables must be prefixed with `VITE_` for Vite to expose them to the client.

| Variable               | Description                            | Required | Default                 |
| ---------------------- | -------------------------------------- | -------- | ----------------------- |
| `VITE_API_URL`         | Base URL for Virgo API backend         | ✅       | `http://localhost:3000` |
| `VITE_API_VERSION_URL` | API version path                       | ❌       | `/api/v1`               |
| `VITE_NODE_ENV`        | Environment: local, dev, staging, prod | ❌       | `local`                 |

| `VITE_OTEL_EXPORTER_OTLP_ENDPOINT` | OpenTelemetry collector endpoint (optional) | ❌ | - |
| `VITE_SERVICE_NAME` | Service name for tracing | ❌ | `service-sre-virgo-web` |
| `VITE_SERVICE_NAMESPACE` | Service namespace for tracing | ❌ | `sre` |

**Example `.env` for Local Development:**

```env
VITE_API_URL=http://localhost:8080
VITE_API_VERSION_URL=/api/v1
VITE_NODE_ENV=local
```

---

## 📚 Project Structure

```
service-sre-virgo-web/
├── src/
│   ├── components/          # Reusable React components
│   │   ├── custom/          # Custom business logic components
│   │   │   └── authCallback.tsx  # OAuth callback handler
│   │   ├── ui/              # shadcn/ui components
│   │   └── refine-ui/       # Refine.dev layout components
│   ├── pages/               # Page components
│   │   ├── login/           # Login page
│   │   ├── users/           # User management pages
│   │   └── tenants/         # Tenant management pages
│   ├── providers/           # Refine providers
│   │   ├── authentication.ts # Auth provider implementation
│   │   └── data.ts          # Data provider for Virgo API
│   ├── hooks/               # Custom React hooks
│   ├── lib/                 # Utility functions
│   ├── config.ts            # Application configuration
│   ├── App.tsx              # Main application component
│   └── index.tsx            # Application entry point
├── public/                  # Static assets
├── .env.example             # Example environment variables
├── package.json             # Dependencies and scripts
├── tsconfig.json            # TypeScript configuration
├── vite.config.ts           # Vite configuration
└── README.md                # This file
```

---

## 🎨 Tech Stack

### Core Framework

- **[React 19](https://react.dev/)**: Modern UI library with latest features
- **[TypeScript 5](https://www.typescriptlang.org/)**: Type-safe JavaScript
- **[Vite 6](https://vite.dev/)**: Next-generation frontend tooling

### UI Framework

- **[Refine.dev](https://refine.dev/)**: React framework for internal tools and admin panels
- **[shadcn/ui](https://ui.shadcn.com/)**: Beautifully designed components built with Radix UI
- **[Tailwind CSS 4](https://tailwindcss.com/)**: Utility-first CSS framework
- **[Radix UI](https://www.radix-ui.com/)**: Unstyled, accessible UI primitives

### Routing & State

- **[React Router 7](https://reactrouter.com/)**: Client-side routing
- **[React Hook Form](https://react-hook-form.com/)**: Performant form validation
- **[TanStack Table](https://tanstack.com/table)**: Headless table library

### Data Visualization

- **[Recharts](https://recharts.org/)**: Composable charting library
- **[Lucide React](https://lucide.dev/)**: Beautiful icon library

### Development Tools

- **[ESLint](https://eslint.org/)**: Code linting
- **[TypeScript ESLint](https://typescript-eslint.io/)**: TypeScript-specific linting

---

## 🧪 Development

### Code Quality

Lint the codebase:

```bash
npm run lint
```

Format code:

```bash
npm run format
```

### Adding New Features

#### 1. Create a New Page

```tsx
// src/pages/example/index.tsx
import { useList } from "@refinedev/core";

export const ExamplePage = () => {
  const { data, isLoading } = useList({ resource: "example" });

  return <div>{/* Your component */}</div>;
};
```

#### 2. Add Route in App.tsx

```tsx
import { ExamplePage } from "./pages/example";

// Inside <Refine> component:
<Route path="/example" element={<ExamplePage />} />;
```

#### 3. Update Data Provider (if needed)

Edit `src/providers/data.ts` to add custom API logic.

---

## 🐳 Docker

### Build Image

From the repository root:

```bash
docker build -t service-sre-virgo-web:latest \
  -f service-sre-virgo-web/Dockerfile \
  .
```

### Run Container

```bash
docker run -d \
  -p 5173:5173 \
  --name virgo-web \
  service-sre-virgo-web:latest
```

---

## 📊 Architecture

```
┌─────────────────────────────────┐
│   Browser (React + Vite)        │
│   service-sre-virgo-web         │
│                                  │
│  ┌────────────────────────────┐ │
│  │  • Refine.dev Framework    │ │
│  │  • shadcn/ui Components    │ │
│  │  • OpenID Connect (PKCE)   │ │
│  │  • Session Cookie Auth     │ │
│  └────────────────────────────┘ │
└────────────┬────────────────────┘
             │ (HTTP + Session Cookie)
             │
┌────────────▼────────────────────────┐
│   service-sre-virgo-api (FastAPI)   │
│   • Business Logic Layer            │
│   • JWT Validation                  │
│   • Session Management              │
└────────────┬────────────────────────┘
             │ (HTTP + API Key)
             │
┌────────────▼────────────────────────┐
│   service-sre-virgo-data (FastAPI)  │
│   • PostgreSQL CRUD Operations      │
│   • Data Validation                 │
└────────────┬────────────────────────┘
             │
┌────────────▼──────────┐
│   PostgreSQL Database │
└───────────────────────┘
```

**Component Architecture:**

- **Authentication Provider**: Handles OAuth flow and session management
- **Data Provider**: RESTful API client for backend communication
- **Router Provider**: React Router integration
- **UI Components**: Modular, reusable shadcn/ui components
- **Pages**: Feature-specific page components (users, tenants, etc.)
