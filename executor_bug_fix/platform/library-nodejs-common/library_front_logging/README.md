# @ailevate/library-front-logging

A Pino-based logging library for Node.js frontend services with built-in OpenTelemetry integration, security features, and Express integration.

## Features

- **Structured Logging**: Built on top of Pino for high-performance structured logging
- **OpenTelemetry Integration**: Automatic inclusion of trace_id and span_id for distributed tracing
- **Security First**: Automatic redaction of sensitive data (authorization headers, secrets, API keys)
- **Express Integration**: Ready-to-use HTTP middleware with request ID generation
- **Development-Friendly**: Pretty printing for local/development environments
- **TypeScript Support**: Full TypeScript support with type definitions
- **Configurable**: Customizable redaction paths and logger configuration

## Installation

```bash
npm install @ailevate/library-front-logging
```

## Quick Start

```typescript
import { LoggerFactory, createHttpLogger } from '@ailevate/library-front-logging'
import express from 'express'

// Create a logger factory
const loggerFactory = new LoggerFactory({
  serviceName: 'my-service',
  nodeEnv: process.env.NODE_ENV
})

// Create logger instance
const logger = loggerFactory.create()

// Create Express app with HTTP logging middleware
const app = express()
app.use(createHttpLogger(logger))

// Use logger in your application
logger.info('Service started', { port: 3000 })
```

## Configuration

### LoggerFactory

The `LoggerFactory` class accepts a configuration object:

```typescript
interface LoggerConfig {
  serviceName: string                    // Required: Service name for logs
  nodeEnv?: string                      // Environment (enables pretty printing for 'local'/'development')
  additionalRedactionPaths?: string[]   // Additional paths to redact
  destination?: DestinationStream       // Custom destination stream
}
```

### Default Redaction Paths

The following paths are automatically redacted:
- `req.headers.authorization`
- `req.headers.cookie`
- `metadata.microsoft.clientSecret`
- `metadata.session.secret`
- `metadata.sendGrid.apiKey`
- `metadata.entra.clientSecret`

### Adding Custom Redaction Paths

```typescript
const loggerFactory = new LoggerFactory({
  serviceName: 'my-service',
  additionalRedactionPaths: [
    'customSecret.apiKey',
    'auth.token',
    'database.password'
  ]
})
```

## Usage Examples

### Basic Logging

```typescript
import { LoggerFactory } from '@ailevate/library-front-logging'

const logger = new LoggerFactory({ serviceName: 'my-service' }).create()

logger.info('User logged in', { userId: '123', email: 'user@example.com' })
logger.error('Database connection failed', { error: err.message })
logger.warn('Rate limit approaching', { currentRequests: 95, limit: 100 })
```

### Express HTTP Logging

```typescript
import express from 'express'
import { LoggerFactory, createHttpLogger } from '@ailevate/library-front-logging'

const app = express()
const logger = new LoggerFactory({ serviceName: 'api-service' }).create()

// Add HTTP logging middleware
app.use(createHttpLogger(logger))

app.get('/users', (req, res) => {
  logger.info('Fetching users', { query: req.query })
  res.json({ users: [] })
})
```

### Request-Scoped Logging

```typescript
import { withRequestId } from '@ailevate/library-front-logging'

app.get('/api/data', (req, res) => {
  const requestLogger = withRequestId(logger, req.id)
  
  requestLogger.info('Processing request', { path: req.path })
  
  // Use requestLogger throughout the request lifecycle
  requestLogger.info('Database query completed')
  requestLogger.info('Response sent')
})
```

### Custom HTTP Logger Options

```typescript
import { createHttpLoggerOptions } from '@ailevate/library-front-logging'

const httpOptions = createHttpLoggerOptions(logger)

// Customize options if needed
const customHttpLogger = require('pino-http')({
  ...httpOptions,
  // Add custom options here
})

app.use(customHttpLogger)
```

## OpenTelemetry Integration

The library automatically integrates with OpenTelemetry to include `trace_id` and `span_id` in every log entry when an active span is present. This helps with distributed tracing and troubleshooting across your microservice infrastructure.

### Automatic Trace Context

When OpenTelemetry tracing is active, the library will automatically add:
- `trace_id`: 128-bit trace identifier (32 hex characters)
- `span_id`: 64-bit span identifier (16 hex characters)

```typescript
// When an OpenTelemetry span is active, logs will include trace context
logger.info('Processing user request', { userId: '123' })

// Output:
// {
//   "level": "INFO",
//   "time": "2025-01-29T16:45:00.000Z",
//   "service": "my-service",
//   "message": "Processing user request",
//   "userId": "123",
//   "trace_id": "12345678901234567890123456789012",
//   "span_id": "1234567890123456",
//   "metadata": {}
// }
```

### Integration with @ailevate/library-front-tracing

The logging library works seamlessly with the tracing library:

```typescript
import { TracingManager } from '@ailevate/library-front-tracing'
import { LoggerFactory } from '@ailevate/library-front-logging'

// Initialize tracing
const tracingManager = new TracingManager({
  serviceName: 'my-service',
  otelEndpoint: 'http://your-otel-collector:4317'
})

await tracingManager.initialize()

// Create logger - will automatically include trace context
const logger = new LoggerFactory({ serviceName: 'my-service' }).create()

// All logs within traced operations will include trace_id and span_id
logger.info('This log will include trace context when inside a traced operation')
```

### Error Handling

The OpenTelemetry integration is designed to be resilient:
- If OpenTelemetry is not available, logs continue to work normally
- If there's no active span, trace_id and span_id are simply omitted
- If OpenTelemetry throws errors, they are caught and logging continues

## Environment Configuration

### Development/Local Environment

When `nodeEnv` is set to `'local'` or `'development'`, the logger automatically enables pretty printing:

```typescript
const logger = new LoggerFactory({
  serviceName: 'my-service',
  nodeEnv: 'development' // or 'local'
}).create()

// Logs will be formatted with colors and human-readable timestamps
```

### Production Environment

In production (or any other environment), logs are output as structured JSON:

```typescript
const logger = new LoggerFactory({
  serviceName: 'my-service',
  nodeEnv: 'production'
}).create()

// Logs will be output as structured JSON for log aggregation systems
```

## Security Features

### Automatic Redaction

Sensitive data is automatically replaced with `********`:

```typescript
logger.info('User authentication', {
  req: {
    headers: {
      authorization: 'Bearer secret-token' // Becomes: '********'
    }
  },
  metadata: {
    microsoft: {
      clientSecret: 'secret-key' // Becomes: '********'
    }
  }
})
```

### Request ID Generation

HTTP middleware automatically generates and tracks request IDs:

- Uses existing `x-request-id` header if present
- Generates new UUID if no header exists
- Sets `X-Request-Id` response header
- Includes request ID in all HTTP logs

## Testing

The library includes comprehensive test coverage. To run tests:

```bash
npm test
npm run test:coverage
```

## Development

```bash
# Install dependencies
npm install

# Build the library
npm run build

# Run tests
npm test

# Lint code
npm run lint

# Format code
npm run format
```

## License

MIT

## Contributing

Please read our contributing guidelines and submit pull requests to help improve this library.
