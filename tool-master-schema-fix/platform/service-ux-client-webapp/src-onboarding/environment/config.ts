export interface Config {
  PROD: boolean
  DEV: boolean
  TEST: boolean
  HELP_URL: string
  REST_BASE_URL: string
  SUPPORT_URL: string
  FOOTER_DOCUMENTATION_URL: string
  FOOTER_COMPANY_WEBSITE_URL: string
  TANSTACK_ROUTER_DEV_TOOLS: boolean
  TANSTACK_QUERY_DEV_TOOLS: boolean
  DASHBOARD_DEV_TOOLS: boolean
  DEFAULT_RANGE_ID: string
  USER_PROFILE_PING_INTERVAL: number
  SUPPORTED_LANGUAGES: string[]
  LAST_COMMIT_HASH: string
  BRANCH_NAME: string
  DEBUG: boolean
  VITE_AG_GRID_LICENSE_KEY: string
  LAUNCHDARKLY_CLIENT_SIDE_ID: string
  LAUNCHDARKLY_CLIENT_SIDE_TIMEOUT_SECONDS: number
  FEATURE_FLAG_OVERRIDES: string
  SEARCH_DEBOUNCE_DELAY_MS: number
  AILEVATE_CUSTOMER_NAME: string
  AILEVATE_CUSTOMER_ENVIRONMENT: string
  AILEVATE_CUSTOMER_BUILD_ID: string
  AILEVATE_GIT_COMMIT_SHA: string
}

export const baseConfig: Config = {
  PROD: import.meta.env.PROD ?? false,
  DEV: import.meta.env.DEV ?? true,
  TEST: import.meta.env.MODE === 'test',
  HELP_URL: import.meta.env.VITE_HELP_URL ?? '',
  REST_BASE_URL: import.meta.env.VITE_REST_BASE_URL ?? '/api',
  SUPPORT_URL: import.meta.env.VITE_SUPPORT_URL ?? '',
  FOOTER_DOCUMENTATION_URL: import.meta.env.VITE_FOOTER_DOCUMENTATION_URL ?? '',
  FOOTER_COMPANY_WEBSITE_URL:
    import.meta.env.VITE_FOOTER_COMPANY_WEBSITE_URL ?? '',
  TANSTACK_ROUTER_DEV_TOOLS:
    import.meta.env.VITE_TANSTACK_ROUTER_DEV_TOOLS === 'true',
  TANSTACK_QUERY_DEV_TOOLS:
    import.meta.env.VITE_TANSTACK_QUERY_DEV_TOOLS === 'true',
  DASHBOARD_DEV_TOOLS: import.meta.env.VITE_DASHBOARD_DEV_TOOLS === 'true',
  DEFAULT_RANGE_ID: import.meta.env.VITE_DEFAULT_RANGE_ID ?? 'last-month',
  USER_PROFILE_PING_INTERVAL: Number(
    import.meta.env.VITE_USER_PROFILE_PING_INTERVAL ?? 10000
  ),
  SUPPORTED_LANGUAGES: ['en'],
  LAST_COMMIT_HASH: import.meta.env.VITE_LAST_COMMIT_HASH ?? '',
  BRANCH_NAME: import.meta.env.VITE_BRANCH_NAME ?? '',
  DEBUG: window.localStorage.getItem('DEBUG') === 'true',
  VITE_AG_GRID_LICENSE_KEY: import.meta.env.VITE_AG_GRID_LICENSE_KEY ?? '',
  LAUNCHDARKLY_CLIENT_SIDE_ID:
    import.meta.env.VITE_LAUNCHDARKLY_CLIENT_SIDE_ID ?? '',
  LAUNCHDARKLY_CLIENT_SIDE_TIMEOUT_SECONDS: Number(
    import.meta.env.VITE_LAUNCHDARKLY_CLIENT_SIDE_TIMEOUT_SECONDS ?? 3
  ),
  FEATURE_FLAG_OVERRIDES: import.meta.env.VITE_FEATURE_FLAG_OVERRIDES ?? '',
  SEARCH_DEBOUNCE_DELAY_MS: Number(
    import.meta.env.VITE_SEARCH_DEBOUNCE_DELAY_MS ?? 300
  ),
  AILEVATE_CUSTOMER_NAME: import.meta.env.VITE_AILEVATE_CUSTOMER_NAME ?? '',
  AILEVATE_CUSTOMER_ENVIRONMENT:
    import.meta.env.VITE_AILEVATE_CUSTOMER_ENVIRONMENT ?? '',
  AILEVATE_CUSTOMER_BUILD_ID:
    import.meta.env.VITE_AILEVATE_CUSTOMER_BUILD_ID ?? '',
  AILEVATE_GIT_COMMIT_SHA: import.meta.env.VITE_AILEVATE_GIT_COMMIT_SHA ?? ''
}

/**
 * Returns onboarding configuration with optional runtime overrides.
 */
export function createConfiguration(overrides: Partial<Config> = {}): Config {
  return {
    ...baseConfig,
    ...overrides
  }
}
