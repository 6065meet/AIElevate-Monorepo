# library-common-metrics

A Prometheus metrics collection library for Node.js services, providing standardized HTTP request tracking and validation error monitoring for Express applications and Axios HTTP clients.

## Features

- 🚀 **Express middleware** for automatic HTTP request tracking
- 📊 **Prometheus metrics** collection with request counters and duration histograms
- 🔍 **Schema validation** tracking for requests and responses
- 🌐 **Axios interceptors** for client-side request monitoring
- 📈 **Built-in metrics endpoint** for Prometheus scraping
- 🛡️ **TypeScript** support with full type safety

## Installation

```bash
npm install library-common-metrics
```

## Quick Start

### Basic Express App Setup

```typescript
import express from 'express'
import { CommonMetrics } from 'library-common-metrics'

const app = express()
const metrics = new CommonMetrics()

// Add metrics middleware to track all HTTP requests
metrics.addMetricsMiddleware(app)

// Create /metrics endpoint for Prometheus scraping
metrics.createMetricsRoute(app)

// Your API routes
app.get('/api/users', (req, res) => {
  res.json({ users: [] })
})

app.listen(3000, () => {
  console.log('Server running on port 3000')
  console.log('Metrics available at http://localhost:3000/metrics')
})
```

### Axios Client Setup

```typescript
import axios from 'axios'
import { CommonMetrics } from 'library-common-metrics'

const metrics = new CommonMetrics()
const apiClient = axios.create({
  baseURL: 'https://api.example.com'
})

// Add metrics tracking to axios client
metrics.trackAxiosRequest(apiClient)

// Now all requests made with this client will be tracked
const response = await apiClient.get('/users')
```

## Core Class: CommonMetrics

The `CommonMetrics` class is the main entry point for the library. It provides methods to instrument both Express applications and Axios clients.

### Constructor

```typescript
import { Registry } from 'prom-client'
import { CommonMetrics } from 'library-common-metrics'

// Use default registry
const metrics = new CommonMetrics()

// Or provide custom registry
const customRegistry = new Registry()
const metrics = new CommonMetrics(customRegistry)
```

### Available Metrics

The library automatically creates and tracks the following Prometheus metrics:

#### Server Metrics (Express)
- `server_http_requests_total` - Counter of HTTP requests
- `server_http_request_duration_seconds` - Histogram of request durations
- `server_http_request_validation_errors_total` - Counter of request validation errors
- `server_http_response_validation_errors_total` - Counter of response validation errors

#### Client Metrics (Axios)
- `client_http_requests_total` - Counter of HTTP requests
- `client_http_request_duration_seconds` - Histogram of request durations
- `client_http_request_validation_errors_total` - Counter of request validation errors
- `client_http_response_validation_errors_total` - Counter of response validation errors

All metrics include labels for:
- `method` - HTTP method (GET, POST, etc.)
- `endpoint` - Request path or route pattern
- `status_code` - HTTP status code
- `error` - Error name (when applicable)

## Express Integration

### Adding Metrics Middleware

The middleware automatically tracks all HTTP requests passing through your Express app:

```typescript
import express from 'express'
import { CommonMetrics } from 'library-common-metrics'

const app = express()
const metrics = new CommonMetrics()

// Add middleware to track all requests
metrics.addMetricsMiddleware(app)

// All routes defined after this will be tracked
app.get('/api/health', (req, res) => res.json({ status: 'ok' }))
app.post('/api/users', (req, res) => res.json({ id: 1 }))
```

### Creating Metrics Endpoint

Expose metrics for Prometheus scraping:

```typescript
// Creates GET /metrics endpoint
metrics.createMetricsRoute(app)
```

The endpoint returns metrics in Prometheus format:

```
# HELP server_http_requests_total Total number of server requests
# TYPE server_http_requests_total counter
server_http_requests_total{method="GET",endpoint="/api/users",status_code="200",error=""} 42

# HELP server_http_request_duration_seconds Request processing time for server requests
# TYPE server_http_request_duration_seconds histogram
server_http_request_duration_seconds_bucket{method="GET",endpoint="/api/users",status_code="200",error="",le="0.1"} 30
```

### Schema Validation Tracking

Track validation errors for API endpoints using Zod schemas:

```typescript
import { z } from 'zod'
import { CommonMetrics } from 'library-common-metrics'

const metrics = new CommonMetrics()

const userRequestSchema = z.object({
  name: z.string(),
  email: z.string().email()
})

const userResponseSchema = z.object({
  id: z.number(),
  name: z.string(),
  email: z.string()
})

// Safe validation (logs errors but doesn't throw)
app.post('/api/users', 
  metrics.trackApiParsePayloadSafe(userRequestSchema, userResponseSchema),
  (req, res) => {
    // Your handler logic
    res.json({ id: 1, name: req.body.name, email: req.body.email })
  }
)

// Strict validation (throws on validation errors)
app.post('/api/users-strict',
  metrics.trackApiParsePayloadStrict(userRequestSchema, userResponseSchema),
  (req, res) => {
    // This will only execute if validation passes
    res.json({ id: 1, name: req.body.name, email: req.body.email })
  }
)
```

## Axios Integration

### Basic Client Tracking

Track HTTP requests made by Axios clients:

```typescript
import axios from 'axios'
import { CommonMetrics } from 'library-common-metrics'

const metrics = new CommonMetrics()
const apiClient = axios.create({
  baseURL: 'https://jsonplaceholder.typicode.com'
})

// Add request tracking
metrics.trackAxiosRequest(apiClient)

// All requests are now tracked
const users = await apiClient.get('/users')     // Tracked
const posts = await apiClient.get('/posts')     // Tracked
```

### Multiple Client Instances

You can track multiple Axios instances with the same metrics instance:

```typescript
const metrics = new CommonMetrics()

const userServiceClient = axios.create({ baseURL: 'https://users.api.com' })
const orderServiceClient = axios.create({ baseURL: 'https://orders.api.com' })

metrics.trackAxiosRequest(userServiceClient)
metrics.trackAxiosRequest(orderServiceClient)

// Both clients are tracked with the same metrics
```

### Client Validation Tracking

Track validation errors for Axios requests and responses:

```typescript
import { AxiosStaticValidator } from '@/library-common-resources/clients/axios'
import { CommonMetrics } from 'library-common-metrics'

const metrics = new CommonMetrics()
const validator = new AxiosStaticValidator(/* your schemas */)

// Connect validation error tracking
metrics.trackAxiosValidation(validator)

// Now validation errors will be tracked in metrics
```

## Advanced Usage

### Custom Registry

Use a custom Prometheus registry for specific use cases:

```typescript
import { Registry } from 'prom-client'
import { CommonMetrics } from 'library-common-metrics'

const customRegistry = new Registry()
const metrics = new CommonMetrics(customRegistry)

// Access the registry directly if needed
const metricsString = await customRegistry.metrics()
```

### Multiple Metrics Instances

Create separate metrics instances for different parts of your application:

```typescript
// Separate metrics for API and background jobs
const apiMetrics = new CommonMetrics()
const jobMetrics = new CommonMetrics()

// Different middleware for different routes
app.use('/api', apiMetrics.trackHttpRequest)
app.use('/jobs', jobMetrics.trackHttpRequest)
```

### Route Pattern Detection

The middleware automatically detects route patterns for better metric labeling:

```typescript
// Route pattern will be '/users/:id' instead of '/users/123'
app.get('/users/:id', (req, res) => {
  res.json({ id: req.params.id })
})
```

## Complete Example

Here's a complete example showing all features:

```typescript
import express from 'express'
import axios from 'axios'
import { z } from 'zod'
import { CommonMetrics } from 'library-common-metrics'

const app = express()
const metrics = new CommonMetrics()

// Express setup
app.use(express.json())
metrics.addMetricsMiddleware(app)
metrics.createMetricsRoute(app)

// Schemas for validation
const createUserSchema = z.object({
  name: z.string(),
  email: z.string().email()
})

const userResponseSchema = z.object({
  id: z.number(),
  name: z.string(),
  email: z.string(),
  createdAt: z.string()
})

// API routes with validation tracking
app.post('/api/users',
  metrics.trackApiParsePayloadSafe(createUserSchema, userResponseSchema),
  async (req, res) => {
    // Simulate external API call
    const externalResponse = await externalApiClient.post('/users', req.body)
    
    res.json({
      id: Date.now(),
      name: req.body.name,
      email: req.body.email,
      createdAt: new Date().toISOString()
    })
  }
)

app.get('/api/users/:id', (req, res) => {
  res.json({
    id: Number(req.params.id),
    name: 'John Doe',
    email: 'john@example.com'
  })
})

// Axios client setup
const externalApiClient = axios.create({
  baseURL: 'https://external-service.com/api'
})

metrics.trackAxiosRequest(externalApiClient)

// Start server
app.listen(3000, () => {
  console.log('Server running on http://localhost:3000')
  console.log('Metrics endpoint: http://localhost:3000/metrics')
})
```

## Singleton Usage

The library also exports a singleton instance for convenience:

```typescript
import { commonMetrics } from 'library-common-metrics'

// Use the singleton instance
commonMetrics.addMetricsMiddleware(app)
commonMetrics.createMetricsRoute(app)
```
