import { QueryClient } from '@tanstack/react-query'
import type { RegisteredRouter } from '@tanstack/react-router'
import { FetchClient } from '@/library-common-resources/http'
import type { useDialogContext } from '@/service-design-system'
import type { useToast } from '@/src/hooks/useToast'
import { router } from '@/src/init/router'
import {
  configureI18n,
  type I18nTypedInit
} from '@/src/libs/i18n/configureI18n'
import { type DebugLogger, getDebugLogger } from '@/src/libs/logger'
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
import { type Config, createConfiguration } from './config'

/**
 * Dialog functions that are injected after DialogProvider is mounted.
 * These allow stores and other non-React code to show dialogs.
 */
export type DialogFunctions = ReturnType<typeof useDialogContext>

/**
 * Toast functions type derived from useToast hook.
 * This allows stores and other non-React code to show toasts.
 */
export type ToastFunctions = ReturnType<typeof useToast>

export interface Environment {
  config: Config
  logger: DebugLogger
  i18n: I18nTypedInit
  router: RegisteredRouter
  restService: RestService
  featureFlagsRestService: FeatureFlagsRestService
  authMethodRestService: AuthMethodRestService
  feedbackRestService: FeedbackRestService
  claimsV1RestService: ClaimsV1RestService
  claimsV2RestService: ClaimsV2RestService
  encounterV2RestService: EncounterV2RestService
  serviceV2RestService: ServiceV2RestService
  recoveryTimelineRestService: RecoveryTimelineRestService
  contractsRestService: ContractsRestService
  emailDigestRestService: EmailDigestRestService
  onboardingRestService: OnboardingRestService
  kpiRestService: KPIRestService
  securitySettingsRestService: SecuritySettingsRestService
  samlRestService: SamlRestService
  userPreferencesRestService: UserPreferencesRestService
  queryClient: QueryClient
  sessionStorage: Storage
  localStorage: Storage
  /**
   * Dialog functions injected after DialogProvider mounts.
   * Use these to show confirmation dialogs or alerts from stores.
   */
  dialogFunctions?: DialogFunctions
  /**
   * Internal setter for dialog functions. Do not call directly.
   */
  _setDialogFunctions: (functions: DialogFunctions) => void
  /**
   * Toast function injected after ToastProvider mounts.
   * Use this to show toast notifications from stores.
   */
  toastFunctions?: ToastFunctions
  /**
   * Internal setter for toast function. Do not call directly.
   */
  _setToastFunctions: (functions: ToastFunctions) => void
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
  const fetchClient = new FetchClient()
  const restService = new RestService(fetchClient)
  const featureFlagsRestService = new FeatureFlagsRestService(fetchClient)
  const authMethodRestService = new AuthMethodRestService(fetchClient)
  const feedbackRestService = new FeedbackRestService(fetchClient)
  const claimsV1RestService = new ClaimsV1RestService(fetchClient)
  const claimsV2RestService = new ClaimsV2RestService(fetchClient)
  const encounterV2RestService = new EncounterV2RestService(fetchClient)
  const serviceV2RestService = new ServiceV2RestService(fetchClient)
  const recoveryTimelineRestService = new RecoveryTimelineRestService(
    fetchClient
  )
  const contractsRestService = new ContractsRestService(fetchClient)
  const emailDigestRestService = new EmailDigestRestService(fetchClient)
  const onboardingRestService = new OnboardingRestService(fetchClient)
  const kpiRestService = new KPIRestService(fetchClient)
  const securitySettingsRestService = new SecuritySettingsRestService(
    fetchClient
  )
  const samlRestService = new SamlRestService(fetchClient)
  const userPreferencesRestService = new UserPreferencesRestService(fetchClient)
  const queryClient = new QueryClient()

  const environment: Environment = {
    config,
    logger,
    i18n,
    router,
    restService,
    featureFlagsRestService,
    authMethodRestService,
    feedbackRestService,
    claimsV1RestService,
    claimsV2RestService,
    encounterV2RestService,
    serviceV2RestService,
    recoveryTimelineRestService,
    emailDigestRestService,
    contractsRestService,
    onboardingRestService,
    kpiRestService,
    securitySettingsRestService,
    samlRestService,
    userPreferencesRestService,
    queryClient,
    sessionStorage: window.sessionStorage,
    localStorage: window.localStorage,
    dialogFunctions: undefined,
    _setDialogFunctions: (functions: DialogFunctions) => {
      environment.dialogFunctions = functions
    },
    toastFunctions: undefined,
    _setToastFunctions: (functions: ToastFunctions) => {
      environment.toastFunctions = functions
    }
  }

  return environment
}
