import { baseConfig } from '../environment/config.ts'
import { createEnvironment } from '../environment/createEnvironment'
import { RootStore } from '../stores/RootStore'
import { Endpoint, getApiUrl } from '../types/endpoints'

const ONBOARDING_APP_PATH = '/onboarding/#/login'

/**
 * The possible outcomes of the bootstrap initialization path.
 */
export enum InitAppStatus {
  READY = 'ready',
  PRODUCT_CONFIGURATION_REQUIRED = 'product-configuration-required'
}

/**
 * Successful initialization result for the main application.
 */
export interface InitAppReadyResult {
  status: InitAppStatus.READY
  rootStore: RootStore
}

/**
 * Initialization result used when the environment must continue in onboarding
 * before the main application can be used.
 */
export interface InitAppProductConfigurationRequiredResult {
  status: InitAppStatus.PRODUCT_CONFIGURATION_REQUIRED
  rootStore: RootStore
}

/**
 * Discriminated union returned by the application bootstrap path.
 */
export type InitAppResult =
  | InitAppReadyResult
  | InitAppProductConfigurationRequiredResult

/**
 * Initializes the application by setting up the environment,
 * registering necessary modules, and creating the root store.
 */
export async function initApp(): Promise<InitAppResult> {
  const environment = await createEnvironment({ config: baseConfig })

  // Ag-Grid Enterprise module registration happens lazily with the grid
  // components (src/lib/agGridSetup.ts) so its bundle stays out of the boot
  // path.

  // Instantiate the root store (and all top-level stores)
  const rootStore = new RootStore(environment)

  // Expose rootStore on window for debugging purposes
  window.__ROOT_STORE = rootStore

  // Log commit hash and branch name in debug mode
  if (environment.config.DEBUG) {
    console.log(
      `LAST_COMMIT_HASH: ${environment.config.LAST_COMMIT_HASH} - BRANCH_NAME: ${environment.config.BRANCH_NAME}`
    )
    console.log('DEBUG ENABLED, CONFIG:', environment.config)
  }

  // Fetch initial feature flags
  await rootStore.stores.rbacStore.fetchFeatureFlags()

  // Check if this environment must complete onboarding before the main app can be used.
  if (rootStore.stores.rbacStore.isOnboardingV2Enabled) {
    const isProductConfigurationRequired =
      await _isProductConfigurationRequired()

    if (isProductConfigurationRequired) {
      return {
        status: InitAppStatus.PRODUCT_CONFIGURATION_REQUIRED,
        rootStore
      }
    }
  }

  // Register debug tools for QA and debugging on window object
  rootStore.stores.debugStore.exposeQaDebugTools()

  return {
    status: InitAppStatus.READY,
    rootStore
  }
}

/**
 * Returns whether this environment must continue in onboarding before the
 * main application can be shown.
 */
async function _isProductConfigurationRequired(): Promise<boolean> {
  const profileUrl = getApiUrl(Endpoint.USERS_PROFILE)
  const needsOnboardingUrl = getApiUrl(Endpoint.PRODUCT_SETUP_NEEDS_ONBOARDING)

  try {
    const profileResponse = await fetch(profileUrl, {
      method: 'GET',
      credentials: 'include'
    })

    if (profileResponse.status === 503) {
      return true
    }

    const needsOnboardingResponse = await fetch(needsOnboardingUrl, {
      method: 'GET',
      credentials: 'include'
    })

    if (!needsOnboardingResponse.ok) {
      return false
    }

    const { needsOnboarding } = await needsOnboardingResponse.json()

    return needsOnboarding === true
  } catch {
    return false
  }
}

/**
 * Performs a client-side redirect to the onboarding application.
 */
export function redirectToOnboarding() {
  window.location.assign(ONBOARDING_APP_PATH)
}
