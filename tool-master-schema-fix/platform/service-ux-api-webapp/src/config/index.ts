import dotenv from 'dotenv'
import { z } from 'zod'

export type AppConfig = typeof appConfig
export type EntraConfig = ReturnType<typeof getEntraConfig>
export type LimiterConfig = typeof LimiterConfig
export type EsIndex = (typeof esIndices)[number]

export const NodeEnvSchema = z
  .enum(['local', 'dev', 'test', 'staging', 'prod'])
  .catch('prod')

export type NodeEnv = z.infer<typeof NodeEnvSchema>

dotenv.config({ quiet: true })

export function getEntraConfig(clientWebAppUrl: string) {
  return {
    identityMetadata: `https://login.microsoftonline.com/test_tenant_id/v2.0/.well-known/openid-configuration`,
    redirectUrl: `${clientWebAppUrl}/api/auth/openid/return`,
    responseType: 'code',
    responseMode: 'query',
    allowHttpForRedirectUrl: true,
    validateIssuer: false,
    issuer: undefined,
    passReqToCallback: false,
    scope: ['profile', 'email', 'offline_access', 'openid']
  }
}

export const LimiterConfig = {
  windowMs: Number.parseInt(process.env.LIMITER_WINDOW_MS || '60000', 10), // Default: 1 minute in ms
  max: Number.parseInt(process.env.LIMITER_MAX_REQUESTS || '1000', 10) // Default: 1000 requests
}

export const esIndices = [
  'authentication_configurations',
  'saml_identity_providers',
  'claim_log_events',
  'claim_encounters',
  'claim_services',
  'claims',
  'connections',
  'contract_modifiers',
  'contract_provisions',
  'contract_standard_charges',
  'email_digest_reports',
  'email_digest_schedulers',
  'execution_steps',
  'organizations',
  'truepay_contracts',
  'truepay_payers',
  'ux_api_cron_job_executions',
  'ux_api_cron_job_schedules',
  'ux_api_cron_leader_lease',
  'user_activity'
] as const

export const appConfig = {
  appBaseUrl: process.env.APP_BASE_URL || 'http://localhost:3000',
  clientWebappBaseUrl:
    process.env.CLIENT_WEBAPP_BASE_URL || 'http://localhost:5173',
  port: Number.parseInt(process.env.PORT || '3000', 10),
  apiGatewayUrl: process.env.API_GATEWAY_URL || 'http://localhost:8000',
  relationalDataRequestTimeoutMs: Number.parseInt(
    process.env.RELATIONAL_DATA_REQUEST_TIMEOUT_MS || '10000',
    10
  ),
  cron: {
    enabled: process.env.CRON_ENABLED === 'true',
    leaderElectionEnabled: process.env.CRON_LEADER_ELECTION_ENABLED === 'true'
  },
  session: {
    secret: process.env.SESSION_SECRET || 'your_session_secret'
  },
  nodeEnv: NodeEnvSchema.parse(process.env.NODE_ENV || 'dev'),
  clientWebappRedirectUrl:
    process.env.CLIENT_WEBAPP_REDIRECT_URL ||
    'http://localhost:3000/login/return',
  clientOnboardingWebappRedirectUrl:
    process.env.CLIENT_ONBOARDING_WEBAPP_REDIRECT_URL ||
    'http://localhost:3000/onboarding/#/login/return',
  sendGrid: {
    apiKey: process.env.SEND_GRID_API_KEY || 'your_sendgrid_api_key',
    fromEmail: process.env.SEND_GRID_FROM || 'email from address'
  },
  apiWebappKey: process.env.API_WEBAPP_KEY || '',
  policyBotPlansQueryUrl:
    'https://api.policybot.app/api/v1/external/plans/queryPlans',
  policyBotCompaniesQueryUrl:
    'https://api.policybot.app/api/v1/external/companies/queryCompanies',
  policyBotPoliciesQueryUrl:
    'https://api.policybot.app/api/v1/external/policies/queryPolicies',
  launchDarkly: {
    sdkKey: process.env.LAUNCHDARKLY_SDK_KEY || 'unknown',
    ailevateCustomerName: process.env.AILEVATE_CUSTOMER_NAME || 'unknown',
    ailevateCustomerEnvironment:
      process.env.AILEVATE_CUSTOMER_ENVIRONMENT || 'unknown',
    ailevateGitCommitSha: process.env.AILEVATE_GIT_COMMIT_SHA || 'unknown'
  },
  entra: getEntraConfig(
    process.env.CLIENT_WEBAPP_BASE_URL || 'http://localhost:5173'
  ),
  limiter: LimiterConfig,
  pdfGeneratorURL: process.env.PDF_GENERATOR_URL || 'http://localhost:4000',
  tracing: {
    otelEndpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
    serviceName: process.env.SERVICE_NAME || 'service-ux-api-webapp',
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
