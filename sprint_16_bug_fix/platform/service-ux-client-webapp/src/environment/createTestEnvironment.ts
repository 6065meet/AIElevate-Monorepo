import { QueryClient } from '@tanstack/react-query'
import axios from 'axios'
import AxiosMockAdapter from 'axios-mock-adapter'
import { createProxyWithSpies } from '@/library-common-resources/testing/utils/createProxyWithSpies'
import { type Config, createConfiguration } from '@/src/environment/config'
import type { Environment } from '@/src/environment/createEnvironment'
import { configureI18nForTest } from '@/src/libs/i18n/configureInitI18nForTest'
import { getDebugLogger } from '@/src/libs/logger'
import AuthMethodRestService from '@/src/libs/RestService/AuthMethodRestService'
import ClaimsRestService from '@/src/libs/RestService/ClaimsRestService'
import KPIRestService from '@/src/libs/RestService/KPIRestService'
import OnboardingRestService from '@/src/libs/RestService/OnboardingRestService'
import ProductSetupRestService from '@/src/libs/RestService/ProductSetupRestService'
import RestService from '@/src/libs/RestService/RestService'
import SecuritySettingsRestService from '@/src/libs/RestService/SecuritySettingsRestService'
import LocalStorageStub from '@/src/test/localStorageStub'

const axiosMockAdapter = new AxiosMockAdapter(axios)

export type CreateTestEnvironmentParams = {
  partialConfig?: Partial<Config>
}

export interface TestEnvironment extends Environment {
  spies: {
    restService: typeof spyedRestService.spies
    authMethodRestService: typeof spyedAuthMethodRestService.spies
    claimsRestService: typeof spyedClaimsRestService.spies
    onboardingRestService: typeof spyedOnboardingRestService.spies
    kPIRestService: typeof spyedKPIRestService.spies
    securitySettingsRestService: typeof spyedSecuritySettingsRestService.spies
    productSetupRestService: typeof spyedProductSetupRestService.spies

    axiosMockAdapter: AxiosMockAdapter
    logger: typeof spyedDebuggerLogger.spies
    i18n: typeof spyedI18n.spies
    localStorage: typeof spyedLocalStorage.spies
    sessionStorage: typeof spyedSessionStorage.spies
    mockClear: () => void
  }
}

/**
 * Create spyed instances of services and utilities.
 */
const spyedRestService = createProxyWithSpies(new RestService(axios))
const spyedAuthMethodRestService = createProxyWithSpies(
  new AuthMethodRestService(axios)
)
const spyedClaimsRestService = createProxyWithSpies(
  new ClaimsRestService(axios)
)
const spyedOnboardingRestService = createProxyWithSpies(
  new OnboardingRestService(axios)
)
const spyedKPIRestService = createProxyWithSpies(new KPIRestService(axios))
const spyedSecuritySettingsRestService = createProxyWithSpies(
  new SecuritySettingsRestService(axios)
)
const spyedProductSetupRestService = createProxyWithSpies(
  new ProductSetupRestService(axios)
)

const spyedI18n = createProxyWithSpies(
  configureI18nForTest(createConfiguration())
)
const spyedDebuggerLogger = createProxyWithSpies(getDebugLogger(true))
const spyedLocalStorage = createProxyWithSpies(new LocalStorageStub())
const spyedSessionStorage = createProxyWithSpies(new LocalStorageStub())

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
  const localSpyedi18n = createProxyWithSpies(configureI18nForTest(config))

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false
      }
    }
  })

  /**
   * Reset all spies recorded calls.
   */
  function mockClear() {
    // Reset axios mocks
    axiosMockAdapter.reset()

    // logger
    spyedDebuggerLogger.spies.mockClear()

    // i18n
    localSpyedi18n.spies.mockClear()

    // localStorage
    spyedLocalStorage.proxy.clear()
    spyedLocalStorage.spies.mockClear()

    // sessionStorage
    spyedSessionStorage.proxy.clear()
    spyedSessionStorage.spies.mockClear()

    // restService
    spyedRestService.spies.mockClear()

    // authMethodRestService
    spyedAuthMethodRestService.spies.mockClear()

    // claimsRestService
    spyedClaimsRestService.spies.mockClear()

    // onboardingRestService
    spyedOnboardingRestService.spies.mockClear()

    // kPIRestService
    spyedKPIRestService.spies.mockClear()

    // securitySettingsRestService
    spyedSecuritySettingsRestService.spies.mockClear()

    // productSetupRestService
    spyedProductSetupRestService.spies.mockClear()
  }

  return {
    config,
    logger: spyedDebuggerLogger.proxy,
    i18n: localSpyedi18n.proxy,

    restService: spyedRestService.proxy,
    authMethodRestService: spyedAuthMethodRestService.proxy,
    claimsRestService: spyedClaimsRestService.proxy,
    onboardingRestService: spyedOnboardingRestService.proxy,
    kpiRestService: spyedKPIRestService.proxy,
    securitySettingsRestService: spyedSecuritySettingsRestService.proxy,
    productSetupRestService: spyedProductSetupRestService.proxy,
    queryClient: queryClient,
    localStorage: spyedLocalStorage.proxy,
    sessionStorage: spyedSessionStorage.proxy,

    spies: {
      restService: spyedRestService.spies,
      authMethodRestService: spyedAuthMethodRestService.spies,
      claimsRestService: spyedClaimsRestService.spies,
      onboardingRestService: spyedOnboardingRestService.spies,
      kPIRestService: spyedKPIRestService.spies,
      securitySettingsRestService: spyedSecuritySettingsRestService.spies,
      productSetupRestService: spyedProductSetupRestService.spies,

      axiosMockAdapter,
      logger: spyedDebuggerLogger.spies,
      i18n: localSpyedi18n.spies,
      localStorage: spyedLocalStorage.spies,
      sessionStorage: spyedSessionStorage.spies,
      mockClear
    }
  }
}
