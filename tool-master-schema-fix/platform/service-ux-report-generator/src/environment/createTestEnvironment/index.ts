import type { PartialDeep } from 'type-fest'
import { deepMerge } from '@/library-common-resources/utils/mergers/deepMerge'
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
  const defaultBaseEnvironment =
    new TestEnvironmentContainer().getBaseEnvironment()

  const baseEnvironment = deepMerge([
    defaultBaseEnvironment,
    params?.baseEnvironment
  ])

  const testEnvironmentContainer = new TestEnvironmentContainer(baseEnvironment)
  const mockingStrategies =
    params?.mockingStrategies || defaultMockingStrategies

  // apply mocking strategies according to the unit test needs
  mockingStrategies.forEach(mockStrategy => {
    mockStrategy(testEnvironmentContainer)
  })

  // silence logs by default in test environment
  testEnvironmentContainer.logger.level = 'silent'

  return testEnvironmentContainer
}
