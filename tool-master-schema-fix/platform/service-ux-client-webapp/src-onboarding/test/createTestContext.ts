import type { Nullable } from '@/library-common-resources/types/helpers'
import {
  createOnboardingTestEnvironment as _createOnboardingTestEnvironment,
  type CreateTestEnvironmentParams,
  type TestEnvironment
} from '@/src-onboarding/environment/createTestEnvironment'
import { RootStore } from '@/src-onboarding/stores/RootStore'

export type TestContext = ReturnType<typeof createTestContext>

/**
 * Creates a reusable onboarding test context with environment and store helpers.
 */
export function createTestContext() {
  let rootStore: Nullable<RootStore> = null
  let environment: Nullable<TestEnvironment> = null

  /**
   * Builds a new root store and caches it for the current test context.
   */
  function _createRootStore(params?: CreateTestEnvironmentParams): RootStore {
    environment = createEnvironment(params)
    rootStore = new RootStore(environment)

    return rootStore
  }

  /**
   * Returns cached test environment or creates a new one.
   */
  function createEnvironment(
    params?: CreateTestEnvironmentParams
  ): TestEnvironment {
    if (!environment) {
      environment = _createOnboardingTestEnvironment(params)
    }

    return environment
  }

  /**
   * Creates and returns stores for tests.
   */
  function createStores(params?: CreateTestEnvironmentParams) {
    return _createRootStore(params).stores
  }

  /**
   * Returns existing stores or initializes them when absent.
   */
  function getStores(params?: CreateTestEnvironmentParams) {
    if (!rootStore) {
      return _createRootStore(params).stores
    }

    return rootStore.stores
  }

  /**
   * Resets mocks and cached context state between tests.
   */
  function restoreAll() {
    vi.restoreAllMocks()
    environment?.spies.mockClear()

    rootStore = null
    environment = null
  }

  /**
   * Exposes vitest spy creator for tests.
   */
  function getMocker() {
    return vi.spyOn
  }

  return {
    createEnvironment,
    createStores,
    getStores,
    restoreAll,
    getMocker
  }
}
