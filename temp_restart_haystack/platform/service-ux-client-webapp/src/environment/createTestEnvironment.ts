import { QueryClient } from '@tanstack/react-query'
import axios from 'axios'
import AxiosMockAdapter from 'axios-mock-adapter'
import { createProxyWithSpies } from '@/library-common-resources/testing/utils/createProxyWithSpies'
import { type Config, createConfiguration } from '@/src/environment/config'
import type { Environment } from '@/src/environment/createEnvironment'
import { router } from '@/src/init/router'
import { configureI18nForTest } from '@/src/libs/i18n/configureInitI18nForTest'
import { getDebugLogger } from '@/src/libs/logger'
import AuthMethodRestService from '@/src/libs/RestService/AuthMethodRestService'
import ClaimsRestService from '@/src/libs/RestService/ClaimsRestService'
import ContractsRestService from '@/src/libs/RestService/ContractsRestService'
import EmailDigestRestService from '@/src/libs/RestService/EmailDigestRestService'
import FeatureFlagsRestService from '@/src/libs/RestService/FeatureFlagsRestService'
import KPIRestService from '@/src/libs/RestService/KPIRestService'
import OnboardingRestService from '@/src/libs/RestService/OnboardingRestService'
import ProductSetupRestService from '@/src/libs/RestService/ProductSetupRestService'
import RestService from '@/src/libs/RestService/RestService'
import SecuritySettingsRestService from '@/src/libs/RestService/SecuritySettingsRestService'
import UserPreferencesRestService from '@/src/libs/RestService/UserPreferencesRestService'
import { DEFAULT_TEST_FEATURE_FLAGS } from '@/src/test/defaultFeatureFlags'
import LocalStorageStub from '@/src/test/localStorageStub'

const axiosMockAdapter = new AxiosMockAdapter(axios)

export type CreateTestEnvironmentParams = {
  partialConfig?: Partial<Config>
}

export interface TestEnvironment extends Environment {
  spies: {
    restService: typeof spiedRestService.spies
    authMethodRestService: typeof spiedAuthMethodRestService.spies
    featureFlagsRestService: typeof spiedFeatureFlagsRestService.spies
    claimsRestService: typeof spiedClaimsRestService.spies
    contractsRestService: typeof spiedContractsRestService.spies
    emailDigestRestService: typeof spiedEmailDigestRestService.spies
    onboardingRestService: typeof spiedOnboardingRestService.spies
    kPIRestService: typeof spiedKPIRestService.spies
    securitySettingsRestService: typeof spiedSecuritySettingsRestService.spies
    userPreferencesRestService: typeof spiedUserPreferencesRestService.spies
    productSetupRestService: typeof spiedProductSetupRestService.spies

    axiosMockAdapter: AxiosMockAdapter
    logger: typeof spiedDebuggerLogger.spies
    i18n: typeof spiedI18n.spies
    router: typeof spiedRouter.spies
    localStorage: typeof spiedLocalStorage.spies
    sessionStorage: typeof spiedSessionStorage.spies
    mockClear: () => void
  }
}

/**
 * Create spied instances of services and utilities.
 */
const spiedRestService = createProxyWithSpies(new RestService(axios))
const spiedFeatureFlagsRestService = createProxyWithSpies(
  new FeatureFlagsRestService(axios)
)
const spiedAuthMethodRestService = createProxyWithSpies(
  new AuthMethodRestService(axios)
)
const spiedClaimsRestService = createProxyWithSpies(
  new ClaimsRestService(axios)
)
const spiedContractsRestService = createProxyWithSpies(
  new ContractsRestService(axios)
)
const spiedEmailDigestRestService = createProxyWithSpies(
  new EmailDigestRestService(axios)
)
const spiedOnboardingRestService = createProxyWithSpies(
  new OnboardingRestService(axios)
)
const spiedKPIRestService = createProxyWithSpies(new KPIRestService(axios))
const spiedSecuritySettingsRestService = createProxyWithSpies(
  new SecuritySettingsRestService(axios)
)
const spiedUserPreferencesRestService = createProxyWithSpies(
  new UserPreferencesRestService(axios)
)
const spiedProductSetupRestService = createProxyWithSpies(
  new ProductSetupRestService(axios)
)
const spiedI18n = createProxyWithSpies(
  configureI18nForTest(createConfiguration())
)
const spiedRouter = createProxyWithSpies(router)
const spiedDebuggerLogger = createProxyWithSpies(getDebugLogger(true))
const spiedLocalStorage = createProxyWithSpies(new LocalStorageStub())
const spiedSessionStorage = createProxyWithSpies(new LocalStorageStub())

/**
 * Create a test environment for unit tests.
 */
export function createTestEnvironment(
  params?: CreateTestEnvironmentParams
): TestEnvironment {
  const testConfig = {
    ...params?.partialConfig,
    // Define specific behavior for tests
    TEST: true
  }

  const config = createConfiguration(testConfig)
  const localspiedi18n = createProxyWithSpies(configureI18nForTest(config))

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false
      }
    }
  })

  // Set up default mocks for common endpoints that are called during store initialization
  axiosMockAdapter.onPost('/api/contracts/payers').reply(200, {
    totals: { count: 0 },
    docs: []
  })

  /**
   * Sets default mock implementations for feature flag service methods.
   *
   * - `getFeatureFlagValue` resolves with the flag's default value from
   *   `DEFAULT_TEST_FEATURE_FLAGS`, silencing the 404 stderr errors that
   *   occur when `_refreshFeatureFlagValue` fires as a fire-and-forget.
   *
   * This is called both at environment creation and inside `mockClear()` so
   * that any per-test mock override is replaced with the clean default before
   * the next test runs.
   */
  function setupDefaultFeatureFlagMocks() {
    spiedFeatureFlagsRestService.spies
      .spyFor('getFeatureFlagValue')
      .mockImplementation(
        (featureFlagKey: keyof typeof DEFAULT_TEST_FEATURE_FLAGS) => {
          const value =
            DEFAULT_TEST_FEATURE_FLAGS[
              featureFlagKey as keyof typeof DEFAULT_TEST_FEATURE_FLAGS
            ] ?? null
          return Promise.resolve({ featureFlagKey, value })
        }
      )
  }

  /**
   * Reset all spies recorded calls.
   */
  function mockClear() {
    // Reset axios mocks
    axiosMockAdapter.reset()

    // Set up default mocks for common endpoints that are called during store initialization
    axiosMockAdapter.onPost('/api/contracts/payers').reply(200, {
      totals: { count: 0 },
      docs: []
    })

    // Re-establish feature flag defaults so no test's override bleeds into the next
    setupDefaultFeatureFlagMocks()

    // logger
    spiedDebuggerLogger.spies.mockClear()

    // i18n
    localspiedi18n.spies.mockClear()

    // localStorage
    spiedLocalStorage.proxy.clear()
    spiedLocalStorage.spies.mockClear()

    // sessionStorage
    spiedSessionStorage.proxy.clear()
    spiedSessionStorage.spies.mockClear()

    // restService
    spiedRestService.spies.mockClear()

    // featureFlagsRestService
    spiedFeatureFlagsRestService.spies.mockClear()

    // authMethodRestService
    spiedAuthMethodRestService.spies.mockClear()

    // claimsRestService
    spiedClaimsRestService.spies.mockClear()

    // contractsRestService
    spiedContractsRestService.spies.mockClear()

    // emailDigestRestService
    spiedEmailDigestRestService.spies.mockClear()

    // onboardingRestService
    spiedOnboardingRestService.spies.mockClear()

    // kPIRestService
    spiedKPIRestService.spies.mockClear()

    // securitySettingsRestService
    spiedSecuritySettingsRestService.spies.mockClear()

    // userPreferencesRestService
    spiedUserPreferencesRestService.spies.mockClear()

    // productSetupRestService
    spiedProductSetupRestService.spies.mockClear()
  }

  // Apply defaults immediately for this environment instance
  setupDefaultFeatureFlagMocks()

  return {
    config,
    logger: spiedDebuggerLogger.proxy,
    i18n: localspiedi18n.proxy,
    router: spiedRouter.proxy,

    restService: spiedRestService.proxy,
    featureFlagsRestService: spiedFeatureFlagsRestService.proxy,
    authMethodRestService: spiedAuthMethodRestService.proxy,
    claimsRestService: spiedClaimsRestService.proxy,
    contractsRestService: spiedContractsRestService.proxy,
    emailDigestRestService: spiedEmailDigestRestService.proxy,
    onboardingRestService: spiedOnboardingRestService.proxy,
    kpiRestService: spiedKPIRestService.proxy,
    securitySettingsRestService: spiedSecuritySettingsRestService.proxy,
    userPreferencesRestService: spiedUserPreferencesRestService.proxy,
    productSetupRestService: spiedProductSetupRestService.proxy,
    queryClient: queryClient,
    localStorage: spiedLocalStorage.proxy,
    sessionStorage: spiedSessionStorage.proxy,
    dialogFunctions: undefined,
    _setDialogFunctions: () => {
      // No-op in test environment
    },
    toastFunctions: undefined,
    _setToastFunctions: () => {
      // No-op in test environment
    },

    spies: {
      restService: spiedRestService.spies,
      featureFlagsRestService: spiedFeatureFlagsRestService.spies,
      authMethodRestService: spiedAuthMethodRestService.spies,
      claimsRestService: spiedClaimsRestService.spies,
      contractsRestService: spiedContractsRestService.spies,
      emailDigestRestService: spiedEmailDigestRestService.spies,
      onboardingRestService: spiedOnboardingRestService.spies,
      kPIRestService: spiedKPIRestService.spies,
      securitySettingsRestService: spiedSecuritySettingsRestService.spies,
      userPreferencesRestService: spiedUserPreferencesRestService.spies,
      productSetupRestService: spiedProductSetupRestService.spies,

      axiosMockAdapter,
      logger: spiedDebuggerLogger.spies,
      i18n: localspiedi18n.spies,
      router: spiedRouter.spies,
      localStorage: spiedLocalStorage.spies,
      sessionStorage: spiedSessionStorage.spies,
      mockClear
    }
  }
}
