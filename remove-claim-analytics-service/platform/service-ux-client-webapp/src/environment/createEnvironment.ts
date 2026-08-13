import { QueryClient } from '@tanstack/react-query'
import type { RegisteredRouter } from '@tanstack/react-router'
import axios from 'axios'
import { router } from '@/src/init/router'
import {
  configureI18n,
  type I18nTypedInit
} from '@/src/libs/i18n/configureI18n'
import { type DebugLogger, getDebugLogger } from '@/src/libs/logger'
import AuthMethodRestService from '@/src/libs/RestService/AuthMethodRestService'
import ClaimsRestService from '@/src/libs/RestService/ClaimsRestService'
import ContractsRestService from '@/src/libs/RestService/ContractsRestService'
import FeatureFlagsRestService from '@/src/libs/RestService/FeatureFlagsRestService'
import KPIRestService from '@/src/libs/RestService/KPIRestService'
import OnboardingRestService from '@/src/libs/RestService/OnboardingRestService'
import ProductSetupRestService from '@/src/libs/RestService/ProductSetupRestService'
import RestService from '@/src/libs/RestService/RestService'
import SecuritySettingsRestService from '@/src/libs/RestService/SecuritySettingsRestService'
import UserPreferencesRestService from '@/src/libs/RestService/UserPreferencesRestService'
import { type Config, createConfiguration } from './config'

export interface Environment {
  config: Config
  logger: DebugLogger
  i18n: I18nTypedInit
  router: RegisteredRouter
  restService: RestService
  featureFlagsRestService: FeatureFlagsRestService
  authMethodRestService: AuthMethodRestService
  claimsRestService: ClaimsRestService
  contractsRestService: ContractsRestService
  onboardingRestService: OnboardingRestService
  kpiRestService: KPIRestService
  securitySettingsRestService: SecuritySettingsRestService
  userPreferencesRestService: UserPreferencesRestService
  productSetupRestService: ProductSetupRestService
  queryClient: QueryClient
  sessionStorage: Storage
  localStorage: Storage
}

export interface EnvironmentParams {
  config: Config
}

/**
 * Create the environment, passed to the root store.
 *
 * Anywere in the app, you can access to the environment from `rootStore.environment`.
 *
 * Example:
 *
 * const { rootStore } = useStores()
 * const thingFromConfig = rootStore.environment.config.XXX
 */
export async function createEnvironment(
  params: EnvironmentParams
): Promise<Environment> {
  const config = createConfiguration(params.config)
  const logger = getDebugLogger(config.DEBUG)
  const i18n = await configureI18n(config)
  const restService = new RestService(axios)
  const featureFlagsRestService = new FeatureFlagsRestService(axios)
  const authMethodRestService = new AuthMethodRestService(axios)
  const claimsRestService = new ClaimsRestService(axios)
  const contractsRestService = new ContractsRestService(axios)
  const onboardingRestService = new OnboardingRestService(axios)
  const kpiRestService = new KPIRestService(axios)
  const securitySettingsRestService = new SecuritySettingsRestService(axios)
  const userPreferencesRestService = new UserPreferencesRestService(axios)
  const productSetupRestService = new ProductSetupRestService(axios)
  const queryClient = new QueryClient()

  return {
    config,
    logger,
    i18n,
    router,
    restService,
    featureFlagsRestService,
    authMethodRestService,
    claimsRestService,
    contractsRestService,
    onboardingRestService,
    kpiRestService,
    securitySettingsRestService,
    userPreferencesRestService,
    productSetupRestService,
    queryClient,
    sessionStorage: window.sessionStorage,
    localStorage: window.localStorage
  }
}
