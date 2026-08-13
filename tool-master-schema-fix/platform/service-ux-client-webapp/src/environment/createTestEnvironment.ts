import { QueryClient } from '@tanstack/react-query'
import { FetchClient } from '@/library-common-resources/http'
import { createProxyWithSpies } from '@/library-common-resources/testing/utils/createProxyWithSpies'
import { type Config, createConfiguration } from '@/src/environment/config'
import type { Environment } from '@/src/environment/createEnvironment'
import { router } from '@/src/init/router'
import { configureI18nForTest } from '@/src/libs/i18n/configureInitI18nForTest'
import { getDebugLogger } from '@/src/libs/logger'
import AuthMethodRestService from '@/src/libs/RestService/AuthMethodRestService'
import ClaimsV1RestService from '@/src/libs/RestService/ClaimsV1RestService'
import ClaimsV2RestService from '@/src/libs/RestService/ClaimsV2RestService'
import ContractsRestService from '@/src/libs/RestService/ContractsRestService'
import EmailDigestRestService from '@/src/libs/RestService/EmailDigestRestService'
import EncounterV2RestService from '@/src/libs/RestService/EncounterV2RestService'
import FeatureFlagsRestService from '@/src/libs/RestService/FeatureFlagsRestService'
import FeedbackRestService from '@/src/libs/RestService/FeedbackRestService'
import KPIRestService from '@/src/libs/RestService/KPIRestService'
import OnboardingRestService from '@/src/libs/RestService/OnboardingRestService'
import RecoveryTimelineRestService from '@/src/libs/RestService/RecoveryTimelineRestService'
import RestService from '@/src/libs/RestService/RestService'
import SamlRestService from '@/src/libs/RestService/SamlRestService'
import SecuritySettingsRestService from '@/src/libs/RestService/SecuritySettingsRestService'
import ServiceV2RestService from '@/src/libs/RestService/ServiceV2RestService'
import UserPreferencesRestService from '@/src/libs/RestService/UserPreferencesRestService'
import { DEFAULT_TEST_FEATURE_FLAGS } from '@/src/test/defaultFeatureFlags'
import { FetchClientSpyRouter } from '@/src/test/FetchClientSpyRouter'
import LocalStorageStub from '@/src/test/localStorageStub'

const spiedFetchClient = createProxyWithSpies(new FetchClient())
const fetchClientMock = new FetchClientSpyRouter(spiedFetchClient.spies)

export type CreateTestEnvironmentParams = {
  partialConfig?: Partial<Config>
}

export interface TestEnvironment extends Environment {
  spies: {
    restService: typeof spiedRestService.spies
    authMethodRestService: typeof spiedAuthMethodRestService.spies
    feedbackRestService: typeof spiedFeedbackRestService.spies
    featureFlagsRestService: typeof spiedFeatureFlagsRestService.spies
    claimsV1RestService: typeof spiedClaimsV1RestService.spies
    claimsV2RestService: typeof spiedClaimsV2RestService.spies
    encounterV2RestService: typeof spiedEncounterV2RestService.spies
    serviceV2RestService: typeof spiedServiceV2RestService.spies
    recoveryTimelineRestService: typeof spiedRecoveryTimelineRestService.spies
    contractsRestService: typeof spiedContractsRestService.spies
    emailDigestRestService: typeof spiedEmailDigestRestService.spies
    onboardingRestService: typeof spiedOnboardingRestService.spies
    kPIRestService: typeof spiedKPIRestService.spies
    securitySettingsRestService: typeof spiedSecuritySettingsRestService.spies
    samlRestService: typeof spiedSamlRestService.spies
    userPreferencesRestService: typeof spiedUserPreferencesRestService.spies

    fetchClientMock: FetchClientSpyRouter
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
const spiedRestService = createProxyWithSpies(
  new RestService(spiedFetchClient.proxy)
)
const spiedFeatureFlagsRestService = createProxyWithSpies(
  new FeatureFlagsRestService(spiedFetchClient.proxy)
)
const spiedAuthMethodRestService = createProxyWithSpies(
  new AuthMethodRestService(spiedFetchClient.proxy)
)
const spiedFeedbackRestService = createProxyWithSpies(
  new FeedbackRestService(spiedFetchClient.proxy)
)
const spiedClaimsV1RestService = createProxyWithSpies(
  new ClaimsV1RestService(spiedFetchClient.proxy)
)
const spiedClaimsV2RestService = createProxyWithSpies(
  new ClaimsV2RestService(spiedFetchClient.proxy)
)
const spiedEncounterV2RestService = createProxyWithSpies(
  new EncounterV2RestService(spiedFetchClient.proxy)
)
const spiedServiceV2RestService = createProxyWithSpies(
  new ServiceV2RestService(spiedFetchClient.proxy)
)
const spiedRecoveryTimelineRestService = createProxyWithSpies(
  new RecoveryTimelineRestService(spiedFetchClient.proxy)
)
const spiedContractsRestService = createProxyWithSpies(
  new ContractsRestService(spiedFetchClient.proxy)
)
const spiedEmailDigestRestService = createProxyWithSpies(
  new EmailDigestRestService(spiedFetchClient.proxy)
)
const spiedOnboardingRestService = createProxyWithSpies(
  new OnboardingRestService(spiedFetchClient.proxy)
)
const spiedKPIRestService = createProxyWithSpies(
  new KPIRestService(spiedFetchClient.proxy)
)
const spiedSecuritySettingsRestService = createProxyWithSpies(
  new SecuritySettingsRestService(spiedFetchClient.proxy)
)
const spiedSamlRestService = createProxyWithSpies(
  new SamlRestService(spiedFetchClient.proxy)
)
const spiedUserPreferencesRestService = createProxyWithSpies(
  new UserPreferencesRestService(spiedFetchClient.proxy)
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
  fetchClientMock.onPost('/api/contracts/payers').reply(200, {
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
          const value = DEFAULT_TEST_FEATURE_FLAGS[featureFlagKey] ?? null
          return Promise.resolve({ featureFlagKey, value })
        }
      )
  }

  /**
   * Reset all spies recorded calls.
   */
  function mockClear() {
    // Reset fetch client mocks
    fetchClientMock.reset()

    // fetchClient
    spiedFetchClient.spies.mockClear()

    // Set up default mocks for common endpoints that are called during store initialization
    fetchClientMock.onPost('/api/contracts/payers').reply(200, {
      totals: { count: 0 },
      docs: []
    })

    // Re-establish feature flag defaults so no test's override bleeds into the next
    setupDefaultFeatureFlagMocks()

    // logger
    spiedDebuggerLogger.spies.mockClear()

    // router
    spiedRouter.spies.mockClear()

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

    // feedbackRestService
    spiedFeedbackRestService.spies.mockClear()

    // claimsV1RestService
    spiedClaimsV1RestService.spies.mockClear()

    // claimsV2RestService
    spiedClaimsV2RestService.spies.mockClear()

    // encounterV2RestService
    spiedEncounterV2RestService.spies.mockClear()

    // serviceV2RestService
    spiedServiceV2RestService.spies.mockClear()

    // recoveryTimelineRestService
    spiedRecoveryTimelineRestService.spies.mockClear()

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
    feedbackRestService: spiedFeedbackRestService.proxy,
    claimsV1RestService: spiedClaimsV1RestService.proxy,
    claimsV2RestService: spiedClaimsV2RestService.proxy,
    encounterV2RestService: spiedEncounterV2RestService.proxy,
    serviceV2RestService: spiedServiceV2RestService.proxy,
    recoveryTimelineRestService: spiedRecoveryTimelineRestService.proxy,
    contractsRestService: spiedContractsRestService.proxy,
    emailDigestRestService: spiedEmailDigestRestService.proxy,
    onboardingRestService: spiedOnboardingRestService.proxy,
    kpiRestService: spiedKPIRestService.proxy,
    securitySettingsRestService: spiedSecuritySettingsRestService.proxy,
    samlRestService: spiedSamlRestService.proxy,
    userPreferencesRestService: spiedUserPreferencesRestService.proxy,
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
      feedbackRestService: spiedFeedbackRestService.spies,
      claimsV1RestService: spiedClaimsV1RestService.spies,
      claimsV2RestService: spiedClaimsV2RestService.spies,
      encounterV2RestService: spiedEncounterV2RestService.spies,
      serviceV2RestService: spiedServiceV2RestService.spies,
      recoveryTimelineRestService: spiedRecoveryTimelineRestService.spies,
      contractsRestService: spiedContractsRestService.spies,
      emailDigestRestService: spiedEmailDigestRestService.spies,
      onboardingRestService: spiedOnboardingRestService.spies,
      kPIRestService: spiedKPIRestService.spies,
      securitySettingsRestService: spiedSecuritySettingsRestService.spies,
      samlRestService: spiedSamlRestService.spies,
      userPreferencesRestService: spiedUserPreferencesRestService.spies,

      fetchClientMock,
      logger: spiedDebuggerLogger.spies,
      i18n: localspiedi18n.spies,
      router: spiedRouter.spies,
      localStorage: spiedLocalStorage.spies,
      sessionStorage: spiedSessionStorage.spies,
      mockClear
    }
  }
}
