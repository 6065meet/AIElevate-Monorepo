import { ensureValue } from '@/library-common-resources/utils/guards'
import type { StandardRangeId } from '@/service-design-system'

export type Config = typeof baseConfig
/**
 * Base configuration values.
 *
 * IMPORTANT: if you add a new configuration value here,
 * make sure to also add it to .env.template (in a commented out line just like the rest)
 * That template is used by vite to only pass environment variables that are allowed to the React app.
 * If the value is only used in production, not Vite, it may still be useful for debugging purposes
 * otherwise the local .env values will have no effect during vite development.
 */
export const BASE_CONFIG_VALUES = {
  ENV_CONFIG_URL: '/env.config.json',
  REST_BASE_URL: '/api', // Default value for REST API base URL - there should be a proxy in place both via vite during development and on the server
  HELP_URL: 'https://docs.ailevate.com/',
  SUPPORT_URL: 'https://ailevate.com/support/',
  FOOTER_DOCUMENTATION_URL: 'https://docs.ailevate.com',
  FOOTER_COMPANY_WEBSITE_URL: 'https://ailevate.com',
  TANSTACK_ROUTER_DEV_TOOLS: false,
  TANSTACK_QUERY_DEV_TOOLS: false,
  DASHBOARD_DEV_TOOLS: false,
  DEFAULT_RANGE_ID: ensureValue<StandardRangeId>('last-month'), // default range id for the date range picker
  USER_PROFILE_PING_INTERVAL: 10000, // defaults to 10 seconds
  SUPPORTED_LANGUAGES: ['en'],
  VITE_AG_GRID_LICENSE_KEY: '', // default empty string, should be set in .env file
  LAUNCHDARKLY_CLIENT_SIDE_ID: '', // Default is the "local" LD environment
  LAUNCHDARKLY_CLIENT_SIDE_TIMEOUT_SECONDS: 3, // Timeout for LaunchDarkly to wait for initialization in seconds
  SHOW_ALL_NOT_IMPLEMENTED: false, // Default is false, should be set in .env file to true to show all not implemented features
  FORCE_FEATURES_ENABLED: [] as string[], // Default is empty, should be set in .env file to enable specific features, overriding launchdarkly flags
  FORCE_FEATURES_DISABLED: [] as string[], // Default is empty, should be set in .env file to disable specific features, overriding launchdarkly flags
  SEARCH_DEBOUNCE_DELAY_MS: 300, // Default debounce delay in milliseconds for search inputs
  AILEVATE_CUSTOMER_NAME: 'unknown', // Default customer name for LaunchDarkly context
  AILEVATE_CUSTOMER_ENVIRONMENT: 'unknown', // Default customer environment for LaunchDarkly context
  AILEVATE_CUSTOMER_BUILD_ID: 'unknown',
  AILEVATE_GIT_COMMIT_SHA: 'unknown'
} as const

/**
 * Configuration of the application.
 */
const baseConfig = {
  PROD: import.meta.env.PROD,
  DEV: import.meta.env.DEV,
  TEST: import.meta.env.TEST,
  ENV_CONFIG_URL:
    process.env.ENV_CONFIG_URL || BASE_CONFIG_VALUES.ENV_CONFIG_URL,
  HELP_URL: process.env.HELP_URL || BASE_CONFIG_VALUES.HELP_URL,
  REST_BASE_URL: process.env.REST_BASE_URL || BASE_CONFIG_VALUES.REST_BASE_URL,
  SUPPORT_URL: process.env.SUPPORT_URL || BASE_CONFIG_VALUES.SUPPORT_URL,
  FOOTER_DOCUMENTATION_URL:
    process.env.FOOTER_DOCUMENTATION_URL ||
    BASE_CONFIG_VALUES.FOOTER_DOCUMENTATION_URL,
  FOOTER_COMPANY_WEBSITE_URL:
    process.env.FOOTER_COMPANY_WEBSITE_URL ||
    BASE_CONFIG_VALUES.FOOTER_COMPANY_WEBSITE_URL,
  TANSTACK_ROUTER_DEV_TOOLS:
    process.env.TANSTACK_ROUTER_DEV_TOOLS === 'true' ||
    BASE_CONFIG_VALUES.TANSTACK_ROUTER_DEV_TOOLS,
  TANSTACK_QUERY_DEV_TOOLS:
    process.env.TANSTACK_QUERY_DEV_TOOLS === 'true' ||
    BASE_CONFIG_VALUES.TANSTACK_QUERY_DEV_TOOLS,
  DASHBOARD_DEV_TOOLS:
    process.env.DASHBOARD_DEV_TOOLS === 'true' ||
    BASE_CONFIG_VALUES.DASHBOARD_DEV_TOOLS,
  DEFAULT_RANGE_ID:
    (process.env.DEFAULT_RANGE_ID as StandardRangeId) ||
    BASE_CONFIG_VALUES.DEFAULT_RANGE_ID,
  USER_PROFILE_PING_INTERVAL: process.env.USER_PROFILE_PING_INTERVAL
    ? Number.parseInt(process.env.USER_PROFILE_PING_INTERVAL)
    : BASE_CONFIG_VALUES.USER_PROFILE_PING_INTERVAL,
  SUPPORTED_LANGUAGES: process.env.SUPPORTED_LANGUAGES
    ? process.env.SUPPORTED_LANGUAGES.split(',')
    : BASE_CONFIG_VALUES.SUPPORTED_LANGUAGES,
  LAST_COMMIT_HASH: process.env.LAST_COMMIT_HASH,
  BRANCH_NAME: process.env.BRANCH_NAME,
  DEBUG:
    process.env.DEBUG === 'true' ||
    window.localStorage.getItem('DEBUG') === 'true',
  VITE_AG_GRID_LICENSE_KEY:
    process.env.VITE_AG_GRID_LICENSE_KEY ||
    BASE_CONFIG_VALUES.VITE_AG_GRID_LICENSE_KEY,
  LAUNCHDARKLY_CLIENT_SIDE_ID:
    process.env.LAUNCHDARKLY_CLIENT_SIDE_ID ||
    BASE_CONFIG_VALUES.LAUNCHDARKLY_CLIENT_SIDE_ID,
  LAUNCHDARKLY_CLIENT_SIDE_TIMEOUT_SECONDS:
    process.env.LAUNCHDARKLY_CLIENT_SIDE_TIMEOUT_SECONDS !== undefined
      ? Number.parseInt(process.env.LAUNCHDARKLY_CLIENT_SIDE_TIMEOUT_SECONDS)
      : BASE_CONFIG_VALUES.LAUNCHDARKLY_CLIENT_SIDE_TIMEOUT_SECONDS,
  SHOW_ALL_NOT_IMPLEMENTED:
    process.env.SHOW_ALL_NOT_IMPLEMENTED === 'true' ||
    BASE_CONFIG_VALUES.SHOW_ALL_NOT_IMPLEMENTED,
  FORCE_FEATURES_ENABLED: process.env.FORCE_FEATURES_ENABLED
    ? process.env.FORCE_FEATURES_ENABLED.split(',')
    : BASE_CONFIG_VALUES.FORCE_FEATURES_ENABLED,
  FORCE_FEATURES_DISABLED: process.env.FORCE_FEATURES_DISABLED
    ? process.env.FORCE_FEATURES_DISABLED.split(',')
    : BASE_CONFIG_VALUES.FORCE_FEATURES_DISABLED,
  SEARCH_DEBOUNCE_DELAY_MS:
    process.env.SEARCH_DEBOUNCE_DELAY_MS !== undefined
      ? Number.parseInt(process.env.SEARCH_DEBOUNCE_DELAY_MS)
      : BASE_CONFIG_VALUES.SEARCH_DEBOUNCE_DELAY_MS,
  AILEVATE_CUSTOMER_NAME:
    process.env.AILEVATE_CUSTOMER_NAME ||
    BASE_CONFIG_VALUES.AILEVATE_CUSTOMER_NAME,
  AILEVATE_CUSTOMER_ENVIRONMENT:
    process.env.AILEVATE_CUSTOMER_ENVIRONMENT ||
    BASE_CONFIG_VALUES.AILEVATE_CUSTOMER_ENVIRONMENT,
  AILEVATE_CUSTOMER_BUILD_ID:
    process.env.AILEVATE_CUSTOMER_BUILD_ID ||
    BASE_CONFIG_VALUES.AILEVATE_CUSTOMER_BUILD_ID,
  AILEVATE_GIT_COMMIT_SHA:
    process.env.AILEVATE_GIT_COMMIT_SHA ||
    BASE_CONFIG_VALUES.AILEVATE_GIT_COMMIT_SHA
} as const

/**
 * Create a new configuration.
 */
export function createConfiguration(
  partialConfig: Partial<Config> = {}
): Config {
  // keep 3 args here to avoid to mutate the baseConfig!
  return Object.assign({}, baseConfig, partialConfig)
}

/**
 * Fetch app configuration.
 */
export function fetchEnvConfig(): Promise<Config> {
  return fetch(baseConfig.ENV_CONFIG_URL)
    .then(response => response.json())
    .then(config => {
      return config
    })
    .catch(error => {
      console.error('Error fetching config', error)
      return {}
    })
}
