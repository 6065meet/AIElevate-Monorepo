/**
 * Centralized route constants for the application
 *
 * This file contains all route path constants to avoid circular dependencies
 * that can occur when components import from lazy route files that import those components.
 *
 * All route constants should be defined here and imported by both:
 * - Route definition files (route.lazy.tsx)
 * - Components and other code that need route paths
 *
 * The ROUTES object is the single source of truth - all individual constants are
 * derived from it to ensure uniqueness and avoid duplication.
 */

/**
 * Type utility that extracts all duplicate values from a record.
 * If there are no duplicates, returns never.
 */
type DuplicateValues<T extends Record<string, string>> = {
  [K in keyof T]: {
    [K2 in keyof T]: K extends K2 ? never : T[K] extends T[K2] ? T[K] : never
  }[keyof T]
}[keyof T]

/**
 * Type utility to ensure all values in a record are unique.
 * If duplicates exist, the type will be an error object instead of the original type.
 */
type AssertUniqueValues<T extends Record<string, string>> = [
  DuplicateValues<T>
] extends [never]
  ? T
  : {
      __ERROR__: 'Duplicate route values detected'
      __DUPLICATES__: DuplicateValues<T>
    }

/**
 * Helper function to create a routes object with compile-time uniqueness checking.
 * TypeScript will show an error if any route values are duplicated.
 */
function defineRoutes<const T extends Record<string, string>>(
  routes: T & AssertUniqueValues<T>
): T {
  return routes
}

/**
 * Record of all routes - single source of truth.
 * TypeScript will error if any route path (value) is duplicated.
 */
export const ROUTES = defineRoutes({
  // Root level routes
  ROOT: '/',
  DASHBOARD: '/dashboard',
  DASHBOARD_PRINT: '/dashboard-print',
  LOGIN: '/login',
  INTERNAL_LOGIN: '/internal-login',
  LOGIN_RETURN: '/login/return',
  ONBOARDING: '/onboarding',
  CLOSE: '/close',
  INVITE_USERS: '/invite-users',

  // Claim Flow shared entry (redirects to the active version)
  CLAIM_FLOW_BASE: '/claim-flow',
  CLAIM_FLOW_INDEX: '/claim-flow/',

  // Claim Flow V1 routes
  CLAIM_FLOW_V1_BASE: '/claim-flow/1',
  CLAIM_FLOW_V1_INDEX: '/claim-flow/1/',
  CLAIM_FLOW_V1_DETAIL: '/claim-flow/1/$id',
  CLAIM_FLOW_V1_TAB: '/claim-flow/1/$id/$tab',

  // Claim Flow V2 routes
  CLAIM_FLOW_V2_BASE: '/claim-flow/2',
  CLAIM_FLOW_V2_INDEX: '/claim-flow/2/',
  CLAIM_FLOW_V2_CLAIMS_BASE: '/claim-flow/2/claims',
  CLAIM_FLOW_V2_CLAIMS_INDEX: '/claim-flow/2/claims/',
  CLAIM_FLOW_V2_CLAIM: '/claim-flow/2/claims/$claimId',
  CLAIM_FLOW_V2_CLAIM_DETAILS: '/claim-flow/2/claims/$claimId/details',
  CLAIM_FLOW_V2_CLAIM_SERVICES: '/claim-flow/2/claims/$claimId/services',
  CLAIM_FLOW_V2_CLAIM_FILES: '/claim-flow/2/claims/$claimId/files',
  CLAIM_FLOW_V2_ENCOUNTERS_BASE: '/claim-flow/2/encounters',
  CLAIM_FLOW_V2_ENCOUNTERS_INDEX: '/claim-flow/2/encounters/',
  CLAIM_FLOW_V2_ENCOUNTER: '/claim-flow/2/encounters/$encounterId',
  CLAIM_FLOW_V2_ENCOUNTER_DETAILS:
    '/claim-flow/2/encounters/$encounterId/details',
  CLAIM_FLOW_V2_ENCOUNTER_CLAIMS:
    '/claim-flow/2/encounters/$encounterId/claims',
  CLAIM_FLOW_V2_ENCOUNTER_FILES: '/claim-flow/2/encounters/$encounterId/files',
  CLAIM_FLOW_V2_SERVICES_BASE: '/claim-flow/2/services',
  CLAIM_FLOW_V2_SERVICES_INDEX: '/claim-flow/2/services/',
  CLAIM_FLOW_V2_SERVICE: '/claim-flow/2/services/$serviceId',
  CLAIM_FLOW_V2_SERVICE_DETAILS: '/claim-flow/2/services/$serviceId/details',
  CLAIM_FLOW_V2_SERVICE_AGENT:
    '/claim-flow/2/services/$serviceId/agents/$agentId',
  CLAIM_FLOW_V2_SERVICE_AGENT_DETAILS:
    '/claim-flow/2/services/$serviceId/agents/$agentId/details',
  CLAIM_FLOW_V2_SERVICE_AGENT_LOGS:
    '/claim-flow/2/services/$serviceId/agents/$agentId/logs',

  // Claim Flow legacy routes (pre-versioning) — redirect to the current default version
  CLAIM_FLOW_LEGACY_DETAIL: '/claim-flow/$claimId',
  CLAIM_FLOW_LEGACY_SERVICES: '/claim-flow/$claimId/services',
  CLAIM_FLOW_LEGACY_RECOMMENDATION: '/claim-flow/$claimId/recommendation',
  CLAIM_FLOW_LEGACY_LOG: '/claim-flow/$claimId/log',
  CLAIM_FLOW_LEGACY_FILES: '/claim-flow/$claimId/files',

  PRINT_CLAIM_RECOMMENDATION: '/print/claim-flow/$id/recommendation',

  // Config routes
  CONFIG: '/config',
  ACCOUNTS: '/config/accounts',
  ACCOUNTS_ADD: '/config/accounts/add',
  ACCOUNTS_EDIT: '/config/accounts/$userId/edit',
  ACCOUNTS_BULK_EDIT: '/config/accounts/bulk-edit',
  ROLES: '/config/roles',
  ROLES_ASSIGN: '/config/roles/assign',
  MAGICLINK: '/config/magiclink',
  MICROSOFT: '/config/microsoft',
  MICROSOFT_GRANT_ACCESS_AND_VALIDATE:
    '/config/microsoft/grant-access-and-validate',
  SECURITY_SETTINGS: '/config/security-settings',
  STATUS: '/config/status',
  DATASTORE_CONNECTION: '/config/datastore-connection',

  // EHR Connection routes
  EHR_CONNECTION: '/ehr-connection',
  EHR_CONNECTION_CREATE: '/ehr-connection/organization/create',
  EHR_CONNECTION_CREATE_CONNECT: '/ehr-connection/organization/create/connect',
  EHR_CONNECTION_CREATE_FILE_SHARE:
    '/ehr-connection/organization/create/file-share',
  EHR_CONNECTION_CREATE_CONFIRM: '/ehr-connection/organization/create/confirm',
  EHR_CONNECTION_EDIT: '/ehr-connection/organization/$organizationId/edit',
  EHR_CONNECTION_TEST: '/ehr-connection/organization/$organizationId/test',

  // Email Digest routes
  EMAIL_DIGEST: '/email-digest',
  EMAIL_DIGEST_CREATE: '/email-digest/create',
  EMAIL_DIGEST_EDIT: '/email-digest/$schedulerId/edit',
  EMAIL_DIGEST_EDIT_DETAILS: '/email-digest/$schedulerId/edit/details',
  EMAIL_DIGEST_EDIT_REPORTS: '/email-digest/$schedulerId/edit/reports',
  EMAIL_DIGEST_REPORT: '/email-digest-report/$reportId',

  // TruePay routes
  TRUE_PAY: '/true-pay',
  TRUE_PAY_STANDARD_CHARGES: '/true-pay/standard-charges',
  TRUE_PAY_ALL_STANDARD_CHARGE_DETAILS:
    '/true-pay/standard-charges/$standardChargeId',
  TRUE_PAY_ALL_STANDARD_CHARGE_SUMMARY:
    '/true-pay/standard-charges/$standardChargeId/summary',
  TRUE_PAY_ALL_STANDARD_CHARGE_EDIT:
    '/true-pay/standard-charges/$standardChargeId/edit',
  TRUE_PAY_ALL_STANDARD_CHARGE_TOP_CLAIMS:
    '/true-pay/standard-charges/$standardChargeId/top-claims',
  TRUE_PAY_CONTRACTS: '/true-pay/contracts',
  TRUE_PAY_PAYERS: '/true-pay/payers',
  TRUE_PAY_CREATE_CONTRACT: '/true-pay/create-contract',
  TRUE_PAY_CREATE_CONTRACT_WITH_ID: '/true-pay/create-contract/$contractId',
  TRUE_PAY_CONTRACT_DETAILS: '/true-pay/contract-details/$contractId',
  TRUE_PAY_CONTRACT_MODIFIERS:
    '/true-pay/contract-details/$contractId/modifiers',
  TRUE_PAY_CONTRACT_MODIFIERS_NEW:
    '/true-pay/contract-details/$contractId/modifiers/new',
  TRUE_PAY_CONTRACT_MODIFIERS_EDIT:
    '/true-pay/contract-details/$contractId/modifiers/$modifierId/edit',
  TRUE_PAY_CONTRACT_PROVISIONS:
    '/true-pay/contract-details/$contractId/provisions',
  TRUE_PAY_CONTRACT_PROVISIONS_NEW:
    '/true-pay/contract-details/$contractId/provisions/new',
  TRUE_PAY_CONTRACT_PROVISIONS_EDIT:
    '/true-pay/contract-details/$contractId/provisions/$provisionId/edit',
  TRUE_PAY_CONTRACT_STANDARD_CHARGES:
    '/true-pay/contract-details/$contractId/standard-charges',
  TRUE_PAY_NEW_STANDARD_CHARGE:
    '/true-pay/contract-details/$contractId/standard-charges/new',
  TRUE_PAY_DUPLICATE_STANDARD_CHARGE:
    '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/duplicate',
  TRUE_PAY_STANDARD_CHARGE:
    '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId',
  TRUE_PAY_STANDARD_CHARGE_SUMMARY:
    '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/summary',
  TRUE_PAY_STANDARD_CHARGE_EDIT:
    '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/edit',
  TRUE_PAY_STANDARD_CHARGE_TOP_CLAIMS:
    '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/top-claims'
})
