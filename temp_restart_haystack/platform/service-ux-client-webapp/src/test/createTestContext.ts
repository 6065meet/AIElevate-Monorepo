import type { Nullable } from '@/library-common-resources/types/helpers'
import {
  createTestEnvironment as _createTestEnvironment,
  type CreateTestEnvironmentParams,
  type TestEnvironment
} from '@/src/environment/createTestEnvironment'
import { RootStore } from '@/src/stores/RootStore'
import type { Stores } from '@/src/stores/types'

export type TestContext = ReturnType<typeof createTestContext>

/**
 * Create a test context containing stubs, mocks and utils functions.
 *
 * See related documentation:
 * https://ailevate.atlassian.net/wiki/spaces/eng/pages/453967927/Testing+with+testContext+and+Service+Mocking
 */
export function createTestContext() {
  let rootStore: Nullable<RootStore<TestEnvironment>> = null
  let environment: Nullable<TestEnvironment>

  /**
   * Create a RootStore with a stub environment.
   */
  function _createRootStore(
    mocks?: CreateTestEnvironmentParams
  ): RootStore<TestEnvironment> {
    environment = createEnvironment(mocks)
    rootStore = new RootStore(environment)

    return rootStore
  }

  /**
   * Create (if not already created) and return a test environment.
   */
  function createEnvironment(
    mocks?: CreateTestEnvironmentParams
  ): TestEnvironment {
    if (!environment) {
      environment = _createTestEnvironment(mocks)
    }
    return environment
  }

  /**
   * Create and return stores.
   */
  function createStores(
    mocks?: CreateTestEnvironmentParams
  ): Stores<TestEnvironment> {
    return _createRootStore(mocks).stores
  }

  /**
   * Return the stores from a newly created RootStore.
   */
  function getStores(
    mocks?: CreateTestEnvironmentParams
  ): Stores<TestEnvironment> {
    if (!rootStore) {
      return _createRootStore(mocks).stores
    }

    return rootStore.stores
  }

  /**
   * Restore all mocks (remove mocks implementation), clear localStorage, etc.
   * To be called into afterEach blocks.
   */
  function restoreAll() {
    vi.restoreAllMocks()
    environment?.spies.mockClear()

    rootStore = null
    environment = null
  }

  /**
   * Return spyOn for convenience.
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
