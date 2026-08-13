import type { PartialDeep } from '@/library-common-resources/types/helpers'
import {
  defaultMockingStrategies,
  type MockingStrategy
} from '@/src/environment/createTestEnvironment/mockingStrategies'
import { TestEnvironmentContainer } from '@/src/environment/TestEnvironmentContainer'
import type { IBaseEnvironment } from '@/src/environment/types'

/**
 * Create a test environment with optional overrides and mocking strategies.
 */
export function createTestEnvironment(params?: {
  baseEnvironment?: PartialDeep<IBaseEnvironment>
  mockingStrategies?: MockingStrategy[]
}) {
  const testEnvironment = new TestEnvironmentContainer(params?.baseEnvironment)
  const mockingStrategies =
    params?.mockingStrategies || defaultMockingStrategies

  // apply mocking strategies according to the unit test needs
  mockingStrategies.forEach(mockStrategy => {
    mockStrategy(testEnvironment)
  })

  // set logger to silent by default for tests, can be overridden in specific tests if needed
  testEnvironment.logger.level = 'silent'

  return testEnvironment
}
