import dotenv from 'dotenv'
import { z } from 'zod'

export type AppConfig = typeof appConfig
export type limiterConfig = typeof limiterConfig

const NodeEnvSchema = z
  .enum(['local', 'dev', 'test', 'staging', 'prod'])
  .catch('prod')

dotenv.config()

export const limiterConfig = {
  windowMs: Number.parseInt(process.env.LIMITER_WINDOW_MS || '60000', 10), // Default: 1 minute in ms
  max: Number.parseInt(process.env.LIMITER_MAX_REQUESTS || '1000', 10) // Default: 1000 requests
}

export const appConfig = {
  appBaseUrl: process.env.APP_BASE_URL || 'http://localhost:4001',
  port: Number.parseInt(process.env.PORT || '4001', 10),
  apiGatewayUrl: process.env.API_GATEWAY_URL || 'http://localhost:8000',
  indices: {
    authentication:
      process.env.AUTHENTICATION_INDEX || 'authentication_configurations'
  },
  nodeEnv: NodeEnvSchema.parse(process.env.NODE_ENV || 'dev'),
  limiter: limiterConfig,
  tracing: {
    otelEndpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
    serviceName: process.env.SERVICE_NAME || 'service-ux-processing',
    serviceNamespace: process.env.SERVICE_NAMESPACE || 'front'
  },
  dev: {
    defaultUserEmail: ''
  }
}

if (process.env.NODE_ENV === 'local') {
  appConfig.dev = {
    defaultUserEmail: process.env.DEV_DEFAULT_USER_EMAIL || ''
  }
}
