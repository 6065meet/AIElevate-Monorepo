import {
  FetchClient,
  type FetchClientInstance
} from '@/library-common-resources/http'
import type { I18nTypedInit } from '../libs/i18n/configureI18n'
import { configureI18n } from '../libs/i18n/configureI18n'
import { createLogger, type DebugLogger } from '../libs/logger'
import { baseConfig, type Config, createConfiguration } from './config'
import { createProductSetupServiceUnavailableInterceptor } from './createProductSetupServiceUnavailableInterceptor'

/**
 * Environment shared across onboarding stores.
 */
export interface Environment {
  config: Config
  logger: DebugLogger
  i18n: I18nTypedInit
  fetchClient: FetchClientInstance
  sessionStorage: Storage
  localStorage: Storage
}

/**
 * Parameters used to build onboarding environment.
 */
export interface CreateEnvironmentParams {
  config?: Partial<Config>
}

/**
 * Creates the onboarding environment with services and tooling.
 */
export async function createEnvironment(
  params: CreateEnvironmentParams = {}
): Promise<Environment> {
  const config = createConfiguration({ ...baseConfig, ...params.config })
  const logger = createLogger({
    debugEnabled: config.DEBUG,
    serviceName: 'service-ux-client-webapp-onboarding'
  })
  const i18n = await configureI18n(config)
  const fetchClient = new FetchClient()

  fetchClient.registerInterceptor(
    createProductSetupServiceUnavailableInterceptor()
  )

  return {
    config,
    logger,
    i18n,
    fetchClient,
    sessionStorage: window.sessionStorage,
    localStorage: window.localStorage
  }
}
