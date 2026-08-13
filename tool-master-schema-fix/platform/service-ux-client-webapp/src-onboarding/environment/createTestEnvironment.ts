import { FetchClient } from '@/library-common-resources/http'
import { createProxyWithSpies } from '@/library-common-resources/testing/utils/createProxyWithSpies'
import type { I18nTypedInit } from '../libs/i18n/configureI18n'
import { getDebugLogger } from '../libs/logger'
import type { Environment } from './createEnvironment'

type FetchClientSpies = ReturnType<
  typeof createProxyWithSpies<FetchClient>
>['spies']

export interface CreateTestEnvironmentParams {
  adminEmail?: string
}

export interface TestEnvironment extends Environment {
  spies: {
    fetchClient: FetchClientSpies
    logger: ReturnType<
      typeof createProxyWithSpies<typeof getDebugLogger>
    >['spies']
    i18n: { mockClear: () => void }
    mockClear: () => void
  }
}

/**
 * Creates a reusable onboarding environment test stub.
 */
export function createOnboardingTestEnvironment(
  params: CreateTestEnvironmentParams = {}
): TestEnvironment {
  const spiedLogger = createProxyWithSpies(getDebugLogger(false))

  const spiedI18n = createProxyWithSpies<I18nTypedInit>({
    i18next: {
      language: 'en'
    },
    i18nHelpers: {
      t: (key: string) => key,
      tPlural: (key: string) => key,
      tUnsafe: (key: string) => key,
      exists: () => true
    },
    i18nFormatters: {}
  })

  const spiedFetchClient = createProxyWithSpies(new FetchClient())

  /**
   * Clears spies and in-memory browser storage between tests.
   */
  function mockClear() {
    spiedFetchClient.spies.mockClear()
    spiedLogger.spies.mockClear()
    spiedI18n.spies.mockClear()
    window.sessionStorage.clear()
    window.localStorage.clear()
  }

  return {
    config: {
      PROD: false,
      DEV: true,
      TEST: true,
      HELP_URL: '',
      REST_BASE_URL: '/api',
      SUPPORT_URL: '',
      FOOTER_DOCUMENTATION_URL: '',
      FOOTER_COMPANY_WEBSITE_URL: '',
      TANSTACK_ROUTER_DEV_TOOLS: false,
      TANSTACK_QUERY_DEV_TOOLS: false,
      DASHBOARD_DEV_TOOLS: false,
      DEFAULT_RANGE_ID: 'last-month',
      USER_PROFILE_PING_INTERVAL: 10000,
      SUPPORTED_LANGUAGES: ['en'],
      LAST_COMMIT_HASH: '',
      BRANCH_NAME: '',
      DEBUG: false,
      VITE_AG_GRID_LICENSE_KEY: '',
      LAUNCHDARKLY_CLIENT_SIDE_ID: '',
      LAUNCHDARKLY_CLIENT_SIDE_TIMEOUT_SECONDS: 3,
      FEATURE_FLAG_OVERRIDES: '',
      SEARCH_DEBOUNCE_DELAY_MS: 300,
      AILEVATE_CUSTOMER_NAME: '',
      AILEVATE_CUSTOMER_ENVIRONMENT: '',
      AILEVATE_CUSTOMER_BUILD_ID: '',
      AILEVATE_GIT_COMMIT_SHA: ''
    },
    logger: spiedLogger.proxy,
    i18n: spiedI18n.proxy,
    fetchClient: spiedFetchClient.proxy,
    sessionStorage: window.sessionStorage,
    localStorage: window.localStorage,
    spies: {
      fetchClient: spiedFetchClient.spies,
      logger: spiedLogger.spies,
      i18n: spiedI18n.spies,
      mockClear
    }
  }
}
