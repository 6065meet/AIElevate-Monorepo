import dotenv from 'dotenv'

// Load environment variables from .env.test if it exists
// NOTE: .env.test is gitignored and currently not used in CI/CD pipelines
// currently, test defaults are set in the test setup file itself
dotenv.config({ path: '.env.test' })

// Mock environment variables needed for tests
process.env.PORT = '3000'
process.env.MICROSOFT_CLIENT_ID = 'test-client-id'
process.env.MICROSOFT_CLIENT_SECRET = 'test-client-secret'
process.env.MICROSOFT_TENANT_ID = 'test-tenant-id'
process.env.NODE_ENV = 'test'

// Enable background processing features for testing
process.env.CRON_ENABLED = 'true'
process.env.CRON_LEADER_ELECTION_ENABLED = 'true'

// Set consistent values for tracing environment variables for tests
// These will be overridden in individual tests as needed
process.env.SERVICE_NAME = 'service-ux-api-webapp'
process.env.SERVICE_NAMESPACE = 'unknown'
process.env.DEPLOYMENT_ENVIRONMENT = 'unknown'
process.env.PLATFORM_NAME = 'unknown'
// Don't set OTEL_EXPORTER_OTLP_ENDPOINT by default - let tests control this
