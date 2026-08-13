import { createConfiguration } from '../environment/config'
import { nativeDateToISODateString } from '../libs/helpers/dates'

/**
 * Type for URL token values that can be passed to endpoint URL functions.
 * Used for replacing placeholders in URL patterns with actual values.
 * Supports primitives, dates, arrays, and objects which get converted appropriately.
 */
export type EndpointTokens = Record<
  string,
  | string
  | number
  | boolean
  | Date
  | null
  | undefined
  | Array<string | number | boolean>
  | Record<string, unknown>
>

/**
 * Enumeration of all API endpoints used throughout the application
 * Organized by functional areas: users, organizations, auth, claims, etc.
 */
export enum Endpoint {
  // User Management
  GET_USERS = '/users/accounts',
  UPSERT_USER = '/users/{email}',
  DELETE_USER = '/users/{email}',
  BULK_EDIT_USERS = '/user_management/bulk/update',
  BULK_DELETE_USERS = '/user_management/bulk/delete',
  GET_ROLES = '/user_management/roles',
  POST_ROLE_USERS = '/user_management/roles/users?page_size=1000',

  // Onboarding
  ONBOARDING_INVITE_USERS = '/onboarding/invite-users',
  ONBOARDING_STEPS = '/onboarding/onboarding-steps',
  ONBOARDING_MAGIC_LINK_REVOKE = '/onboarding/magic-link/revoke',

  // Organization Management
  ORGANIZATION_LIST = '/organizations/all',
  EHR_VENDORS = '/organizations/ehr-vendors',
  EHR_CONNECTION = '/connections/{connectionId}',
  TEST_CONNECTION = '/connections/test-connection',
  TEST_CONNECTION_PARTIAL = '/connections/test-connection/{connectionId}',
  ORGANIZATION_CREATE = '/organizations/multiconnection/create',
  ORGANIZATION_DELETE = '/organizations/{organizationId}',
  ORGANIZATION_UPDATE = '/organizations/multiconnection/{organizationId}',
  ORGANIZATION_TEST_CONNECTION = '/connections/test-connection/{organizationId}/{connectionId}',
  CONNECTION_UPDATE = '/connections/{connectionId}',
  CONNECTION_UPDATE_PARTIAL = '/connections/{connectionId}',
  ORGANIZATION_STATUS_CHECK = '/organizations/status-check',
  ORGANIZATION_EHR_NOTE_TOGGLE = '/organizations/{organizationId}/notes',

  // Organization Management (Legacy - single connection)
  ORGANIZATION_CREATE_LEGACY = '/organizations/create',
  ORGANIZATION_UPDATE_LEGACY = '/organizations/{organizationId}',

  // Authentication
  LOGIN_METHODS = '/login_methods',
  LOGIN_METHOD_STATUS = '/auth/{type}',
  MAGIC_LINK_EMAIL = '/auth/request-magic-link',
  INTERNAL_LOGIN = '/internal/auth/login',
  MAGIC_LINK_VERIFY = '/auth/verify-magic-link?code={token}',
  MAGIC_LINK_SETTINGS_URL = '/auth/email',
  MICROSOFT_LOGIN_URL = '/auth/openid',
  MICROSOFT_AUTH_SETTINGS_URL = '/auth/microsoft',
  MICROSOFT_GRANT_ACCESS_URL = '/entra/grant-access',
  MICROSOFT_GRANT_ACCESS_VALIDATE_URL = '/entra/validate',
  SECURITY_SETTINGS_URL = '/security/config',
  LOGOUT = '/auth/logout',

  // Dashboard & Analytics
  DASHBOARD_OVERVIEW = '/dashboard/v1/welcome_message?orgs={organizationIds}&start_date={start}&end_date={end}',
  KPI = '/kpi/{kpi}',
  WELCOME = '/kpi/welcome',
  DENIAL_CODE = '/kpi/denial_code',
  DENIED_CLAIMS_EXPANDED = '/kpi/denied_claims_expanded',
  HEALTH_STATUS = '/health',
  USERS_PROFILE = '/users/profile',

  // Claims Management
  GET_CLAIMS = '/claims',
  GET_CLAIM_BY_ID = '/claims/{id}',
  GET_CLAIM_LOGS = '/claims/logs/{id}',
  GET_CLAIM_LOG = '/claims/logs/details/{traceId}',
  POST_CLAIM_FEEDBACK = '/claims/feedback',
  GET_CLAIM_FILTER_OPTIONS = '/claims/filter-options',
  DOWNLOAD_CLAIM_EDI = '/claims/{claimId}/edi/download',

  // TruePay
  LIST_CONTRACTS = '/true-pay/contracts',
  CREATE_CONTRACT = '/true-pay/contracts',
  DELETE_CONTRACT = '/true-pay/contracts/{id}',
  PUBLISH_CONTRACT = '/true-pay/contracts/{contractId}/{status}',
  LIST_CONTRACT_PAYERS = '/true-pay/payers',
  GET_PAYER_BY_ID = '/true-pay/payers/{id}',
  GET_CONTRACT_DETAILS = '/true-pay/contracts/{id}',
  GET_CONTRACT_MODIFIERS = '/true-pay/contracts/{id}/modifiers',
  POST_CONTRACT_MODIFIER = '/true-pay/modifiers',
  PUT_CONTRACT_MODIFIER = '/true-pay/modifiers/{modifierId}',
  DELETE_CONTRACT_MODIFIER = '/true-pay/modifiers/{modifierId}',
  GET_CONTRACT_PROVISIONS = '/true-pay/contracts/{id}/provisions',
  POST_CONTRACT_PROVISION = '/true-pay/provisions',
  PUT_CONTRACT_PROVISION = '/true-pay/provisions/{provisionId}',
  DELETE_CONTRACT_PROVISION = '/true-pay/provisions/{provisionId}',
  GET_CONTRACT_CHARGES = '/true-pay/contracts/{id}/charges',
  GET_ALL_CHARGES = '/true-pay/charges',
  POST_STANDARD_CHARGE = '/true-pay/charges',
  PUT_STANDARD_CHARGE = '/true-pay/charges/{chargeId}',
  DELETE_STANDARD_CHARGE = '/true-pay/charges/{chargeId}',
  GET_TOP_CLAIMS = '/claims/top',

  // TruePay Legacy endpoints
  GET_CONTRACT_TEMPLATE = '/true-pay/contracts/template',
  UPLOAD_CONTRACT_AGENT = '/true-pay/contracts/{contractId}/upload/agent',
  UPLOAD_CONTRACT_PROGRESS = '/true-pay/contracts/{contractId}/upload/progress',

  // Product Setup
  PRODUCT_SETUP_CONFIG = '/product-setup/config',
  PRODUCT_SETUP_CONFIG_APPLY = '/product-setup/config/apply',
  PRODUCT_SETUP_CONFIG_TEST = '/product-setup/config/test',
  PRODUCT_SETUP_STATUS = '/product-setup/status',

  // User Preferences
  USER_PREFERENCES = '/user_preferences',

  // Email Digest
  GET_EMAIL_DIGEST_SCHEDULERS = '/email-digest/schedulers',
  GET_EMAIL_DIGEST_SCHEDULER = '/email-digest/schedulers/{schedulerId}',
  POST_EMAIL_DIGEST_SCHEDULER = '/email-digest/schedulers',
  PUT_EMAIL_DIGEST_SCHEDULER = '/email-digest/schedulers/{schedulerId}',
  DELETE_EMAIL_DIGEST_SCHEDULER = '/email-digest/schedulers/{schedulerId}',
  GET_EMAIL_DIGEST_REPORTS = '/email-digest/reports',
  POST_EMAIL_DIGEST_SCHEDULER_PREVIEW = '/email-digest/email-reports/preview',
  GET_EMAIL_DIGEST_PUBLIC_REPORT = '/email-digest/email-reports/{reportId}',
  GET_EMAIL_DIGEST_PUBLIC_REPORT_DETAILS = '/email-digest/email-reports/{reportId}/details',
  GET_EMAIL_DIGEST_PUBLIC_REPORT_VALIDATE = '/email-digest/email-reports/{reportId}/validate',
  USER_PREFERENCE = '/user_preferences/{preferenceName}',

  // Feature Flags
  FEATURE_FLAGS = '/feature-flags',
  FEATURE_FLAG_VALUE = '/feature-flags/{featureFlagKey}',

  // Export & Utilities
  PDF_EXPORT = '/export/pdf'
}

/**
 * Replaces URL tokens with their corresponding values
 * Handles dates, arrays, objects, and primitive values
 */
function replaceTokens(
  url: string,
  tokens?: EndpointTokens,
  valueIfUndefined = '',
  valueIfNull = ''
): string {
  if (!tokens || !url) return url

  let resultingUrl = url

  // Replace URL tokens with their values
  for (const key of Object.keys(tokens)) {
    let value = tokens[key]

    if (value === undefined) value = valueIfUndefined
    if (value === null) value = valueIfNull

    // Check if it's a date
    if (value instanceof Date) {
      // If the value is a date, we can format it
      // Note: ideally all date conversions now happen before this point (using methods in dates.ts), this is a fallback
      value = nativeDateToISODateString(value)
    }

    if (Array.isArray(value)) value = value.map(v => String(v)).join(',')
    else if (typeof value === 'object') {
      // If the value is an object, we can stringify it
      value = JSON.stringify(value)
    }

    resultingUrl = resultingUrl.replace(`{${key}}`, String(value))
  }

  return resultingUrl
}

/**
 * Constructs API URLs by combining base URL with endpoints and replacing tokens
 */
export function getApiUrl(
  endpoint?: Endpoint,
  tokens: EndpointTokens | undefined = undefined
): string {
  const config = createConfiguration()
  let result = config.REST_BASE_URL

  if (endpoint) {
    // Safely append the endpoint to the URL
    let sanitizeEndpoint = endpoint as string

    if (result.endsWith('/')) {
      result = result.slice(0, -1)
    }

    if (sanitizeEndpoint.startsWith('/')) {
      sanitizeEndpoint = sanitizeEndpoint.slice(1)
    }

    result += `/${sanitizeEndpoint}`
  }

  return replaceTokens(result, tokens)
}
