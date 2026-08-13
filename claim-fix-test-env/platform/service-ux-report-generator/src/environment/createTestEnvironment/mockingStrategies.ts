import type { TestEnvironmentContainer } from '@/src/environment/TestEnvironmentContainer'

export type MockingStrategy = (
  testEnvironmentContainer: TestEnvironmentContainer
) => void

export const defaultMockingStrategies: MockingStrategy[] = []
