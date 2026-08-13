# @ailevate/library-front-tracing

OpenTelemetry distributed tracing library for Node.js frontend services at Ailevate.

## Overview

This library provides a standardized way to implement OpenTelemetry distributed tracing across Ailevate's Node.js frontend services. It automatically instruments applications and exports trace data to OTLP-compatible backends.

## Features

- 🚀 Easy initialization with minimal configuration
- 📊 Automatic instrumentation for Node.js applications
- 🔧 Configurable service metadata (name, namespace, environment)
- 🧹 Graceful shutdown with proper cleanup
- 🧪 Built-in testing utilities
- 📝 TypeScript support with full type definitions
- 🔍 Comprehensive logging for debugging

## Installation

```bash
npm install @ailevate/library-front-tracing
```

## Quick Start

### Basic Usage

```typescript
import { initializeTracing } from '@ailevate/library-front-tracing'

// Initialize tracing at the very beginning of your application
initializeTracing({
  otelEndpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
  serviceName: 'my-frontend-service',
  serviceNamespace: 'frontend',
  deploymentEnvironment: 'production'
})

// Your application code here...
```

### Advanced Usage with TracingManager

```typescript
import { TracingManager } from '@ailevate/library-front-tracing'

const tracingManager = new TracingManager({
  otelEndpoint: 'http://localhost:4317',
  serviceName: 'my-service',
  serviceNamespace: 'frontend',
  deploymentEnvironment: 'development',
  platformName: 'docker',
  logger: customLogger // Optional custom logger
})

// Initialize tracing
const success = await tracingManager.initialize()
if (success) {
  console.log('Tracing initialized successfully')
}

// Check if tracing is active
if (tracingManager.isActive()) {
  // Tracing is running
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  await tracingManager.shutdown()
  process.exit(0)
})
```

## Configuration

### TracingConfig Interface

```typescript
interface TracingConfig {
  /** The endpoint URL for the OTLP trace exporter (required) */
  otelEndpoint?: string
  /** The name of the service (optional, defaults to 'unknown-service') */
  serviceName?: string
  /** The namespace of the service (optional, defaults to 'unknown') */
  serviceNamespace?: string
  /** The deployment environment (optional, defaults to 'unknown') */
  deploymentEnvironment?: string
  /** The platform name (optional, defaults to 'unknown') */
  platformName?: string
  /** Custom logger function (optional) */
  logger?: TracingLogger
}
```

### Environment Variables

The library automatically reads these environment variables:

- `OTEL_EXPORTER_OTLP_ENDPOINT`: OTLP endpoint URL
- `SERVICE_NAME`: Service name
- `SERVICE_NAMESPACE`: Service namespace
- `DEPLOYMENT_ENVIRONMENT`: Deployment environment
- `PLATFORM_NAME`: Platform name

## API Reference

### Global Functions

#### `initializeTracing(config: TracingConfig): Promise<boolean>`

Initialize global tracing with the provided configuration.

**Returns:** `Promise<boolean>` - `true` if initialization was successful, `false` otherwise.

#### `shutdownTracing(): Promise<void>`

Shutdown global tracing and clean up resources.

#### `getTracingManager(): TracingManager | null`

Get the global tracing manager instance.

#### `resetTracingForTesting(): void`

Reset global tracing state (for testing purposes only).

### TracingManager Class

#### `constructor(config: TracingConfig)`

Create a new TracingManager instance.

#### `async initialize(): Promise<boolean>`

Initialize OpenTelemetry tracing.

#### `async shutdown(): Promise<void>`

Shutdown tracing and clean up resources.

#### `isActive(): boolean`

Check if tracing is currently active.

#### `getConfig(): TracingConfig`

Get the current configuration.

#### `reset(): void`

Reset the SDK state (for testing purposes).

### Custom Logger Interface

```typescript
interface TracingLogger {
  info: (message: any) => void
  warn: (message: any) => void
  error: (message: any) => void
}
```

## Integration Examples

### Express.js Application

```typescript
import express from 'express'
import { initializeTracing, shutdownTracing } from '@ailevate/library-front-tracing'

// Initialize tracing BEFORE importing other modules
initializeTracing({
  otelEndpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
  serviceName: 'my-express-api',
  serviceNamespace: 'frontend'
})

const app = express()

// Your routes and middleware here...

const server = app.listen(3000, () => {
  console.log('Server running on port 3000')
})

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('Shutting down...')
  server.close(() => {
    shutdownTracing().then(() => {
      process.exit(0)
    })
  })
})
```

### With Custom Logger (Pino Example)

```typescript
import pino from 'pino'
import { TracingManager } from '@ailevate/library-front-tracing'

const logger = pino()

const tracingManager = new TracingManager({
  otelEndpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
  serviceName: 'my-service',
  serviceNamespace: 'frontend',
  logger: {
    info: (message) => logger.info(message),
    warn: (message) => logger.warn(message),
    error: (message) => logger.error(message)
  }
})

await tracingManager.initialize()
```

## Testing

### Unit Testing with Vitest

```typescript
import { beforeEach, describe, expect, it } from 'vitest'
import { TracingManager, resetTracingForTesting } from '@ailevate/library-front-tracing'

describe('My Service', () => {
  beforeEach(() => {
    // Reset tracing state before each test
    resetTracingForTesting()
  })

  it('should initialize tracing', async () => {
    const manager = new TracingManager({
      otelEndpoint: 'http://localhost:4317',
      serviceName: 'test-service'
    })

    const result = await manager.initialize()
    expect(result).toBe(true)
    expect(manager.isActive()).toBe(true)
  })
})
```

### Mock Configuration for Testing

```typescript
const mockTracingConfig = {
  otelEndpoint: 'http://localhost:4317',
  serviceName: 'test-service',
  serviceNamespace: 'test',
  deploymentEnvironment: 'test',
  platformName: 'test'
}
```

## Best Practices

1. **Initialize Early**: Call `initializeTracing()` at the very beginning of your application, before importing other modules.

2. **Environment-based Configuration**: Use environment variables for configuration to support different deployment environments.

3. **Graceful Shutdown**: Always call `shutdownTracing()` during application shutdown to ensure traces are properly exported.

4. **Error Handling**: Check the return value of `initialize()` to ensure tracing was set up correctly.

5. **Testing**: Use `resetTracingForTesting()` in your test setup to ensure clean state between tests.

## Troubleshooting

### Common Issues

#### "Tracing initialization failed"

- Check that the `otelEndpoint` is correct and accessible
- Verify network connectivity to the OTLP endpoint
- Ensure the endpoint supports gRPC protocol

#### "Missing endpoint" warning

- Set the `OTEL_EXPORTER_OTLP_ENDPOINT` environment variable
- Or provide `otelEndpoint` in the configuration object

#### No traces appearing

- Verify the OTLP endpoint is receiving data
- Check that your application is generating HTTP requests or other instrumented operations
- Ensure the tracing was initialized successfully

### Debug Logging

The library provides comprehensive logging for debugging. Check the console output or your custom logger for:

- Initialization success/failure messages
- Configuration details
- Error messages with context

## Migration from service-ux-api-webapp

If you're migrating from the original tracing implementation:

### Before (Original Implementation)

```typescript
import { initializeTracing, shutdownTracing } from './lib/tracing'

initializeTracing()
```

### After (Using Library)

```typescript
import { initializeTracing, shutdownTracing } from '@ailevate/library-front-tracing'

initializeTracing({
  otelEndpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
  serviceName: process.env.SERVICE_NAME || 'service-ux-api-webapp',
  serviceNamespace: process.env.SERVICE_NAMESPACE || 'front'
})
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Add tests for your changes
4. Ensure all tests pass
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For questions or issues, please:

1. Check the troubleshooting section above
2. Search existing issues on GitHub
3. Create a new issue with detailed information about your problem

## Changelog

### 0.1.0

- Initial release
- Basic OpenTelemetry tracing functionality
- Support for Node.js auto-instrumentations
- OTLP gRPC exporter
- Configurable service metadata
- Comprehensive testing utilities
