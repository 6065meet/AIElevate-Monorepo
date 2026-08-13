import type { Express } from 'express'
import { App, type ExpressCreationOptions } from '@/src/App'
import type { TestEnvironmentContainer } from '@/src/environment/TestEnvironmentContainer'

/**
 * Create the app with a test environment container and optional express creation options.
 */
export function createTestApp(
  testEnvironmentContainer: TestEnvironmentContainer,
  options?: {
    expressCreateOptions?: ExpressCreationOptions
  }
): {
  expressApp: Express
  testEnvironmentContainer: TestEnvironmentContainer
} {
  const expressCreateOptions: ExpressCreationOptions = {
    preMiddlewares: [],
    ...options?.expressCreateOptions
  }

  const { expressApp } = new App(testEnvironmentContainer).create(
    expressCreateOptions
  )

  return { expressApp, testEnvironmentContainer }
}
