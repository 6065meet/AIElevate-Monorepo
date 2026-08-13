import dotenv from 'dotenv'
import { z } from 'zod'

dotenv.config()

export type AppConfig = typeof appConfig
export type LimiterConfig = typeof LimiterConfig
export type EsIndex = (typeof esIndices)[number]

export const esIndices = [
  'ux_api_cron_job_executions',
  'ux_api_cron_job_schedules',
  'ux_api_cron_leader_lease',
  'email_digest_schedulers',
  'email_digest_reports',
  'organizations'
] as const

const NodeEnvSchema = z
  .enum(['local', 'dev', 'test', 'staging', 'prod'])
  .catch('prod')

const PdfFormatSchema = z
  .enum([
    'letter',
    'legal',
    'tabloid',
    'ledger',
    'a0',
    'a1',
    'a2',
    'a3',
    'a4',
    'a5',
    'a6'
  ])
  .catch('letter')

const LifeCycleEventSchema = z.enum([
  'load',
  'domcontentloaded',
  'networkidle0',
  'networkidle2'
])

const parseWaitUntil = (value: string | undefined) => {
  if (!value) return 'domcontentloaded'
  if (value.includes(',')) {
    return value.split(',').map(v => LifeCycleEventSchema.parse(v.trim()))
  }
  return LifeCycleEventSchema.parse(value)
}

const parseStringArray = (value: string | undefined, defaults: string[]) => {
  if (!value) return defaults
  return value.split(',').map(v => v.trim())
}

export const LimiterConfig = {
  windowMs: Number.parseInt(process.env.LIMITER_WINDOW_MS || '60000', 10),
  max: Number.parseInt(process.env.LIMITER_MAX_REQUESTS || '1000', 10)
}

export const appConfig = {
  appBaseUrl: process.env.APP_BASE_URL || 'http://localhost:4000',
  port: Number.parseInt(process.env.PORT || '4000', 10),
  nodeEnv: NodeEnvSchema.parse(process.env.NODE_ENV || 'local'),
  debug: process.env.DEBUG === 'true',
  headless: process.env.HEADLESS !== 'false',
  pdf: {
    format: PdfFormatSchema.parse(process.env.PDF_FORMAT || 'letter'),
    printBackground: process.env.PDF_PRINT_BACKGROUND !== 'false',
    margin: {
      top: process.env.PDF_MARGIN_TOP || '20px',
      right: process.env.PDF_MARGIN_RIGHT || '20px',
      bottom: process.env.PDF_MARGIN_BOTTOM || '20px',
      left: process.env.PDF_MARGIN_LEFT || '20px'
    }
  },
  navigation: {
    waitUntil: parseWaitUntil(process.env.NAVIGATION_WAIT_UNTIL)
  },
  allowedDomains: parseStringArray(process.env.ALLOWED_DOMAINS, [
    'localhost',
    '127.0.0.1',
    'ailevate.com',
    'app.dev-env.eng.ailevate.com',
    'app.staging-env.eng.ailevate.com',
    'app.test-env.eng.ailevate.com'
  ]),
  allowedPorts: parseStringArray(process.env.ALLOWED_PORTS, [
    '80',
    '443',
    '4000',
    '5173'
  ]),
  tracing: {
    otelEndpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT || undefined,
    serviceName: process.env.SERVICE_NAME || 'service-ux-report-generator',
    serviceNamespace: process.env.SERVICE_NAMESPACE || 'front'
  },
  cron: {
    enabled: process.env.CRON_ENABLED === 'true',
    leaderElectionEnabled: process.env.CRON_LEADER_ELECTION_ENABLED === 'true'
  },
  apiGatewayUrl: process.env.API_GATEWAY_URL || 'http://localhost:8000',
  clientWebappBaseUrl:
    process.env.CLIENT_WEBAPP_BASE_URL || 'http://localhost:5173',
  publicApiBaseUrl: process.env.PUBLIC_API_BASE_URL || 'http://localhost:3000',
  apiWebappKey: process.env.API_WEBAPP_KEY || '',
  reportImage: {
    outputDir: process.env.REPORT_IMAGE_OUTPUT_DIR || './report-images'
  },
  reportRetentionDays: Number.parseInt(
    process.env.REPORT_RETENTION_DAYS || '30',
    10
  ),
  sendGrid: {
    apiKey: process.env.SEND_GRID_API_KEY || 'your_sendgrid_api_key',
    fromEmail: process.env.SEND_GRID_FROM || 'email from address'
  },
  limiter: LimiterConfig
}
