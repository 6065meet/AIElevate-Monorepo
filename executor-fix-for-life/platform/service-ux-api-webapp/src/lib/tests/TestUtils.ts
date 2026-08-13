import request_ from 'supertest'
import {
  createFixture as createFixture_,
  createFixtures as createFixtures_
} from '@/library-common-resources/testing/utils'
import {
  createTestApp as createTestApp_,
  defaultTestPreMiddlewares as defaultTestPreMiddlewares_,
  mockUserMiddleware as mockUserMiddleware_
} from '@/src/App/createTestApp'
import { createTestEnvironment as createTestEnvironment_ } from '@/src/environment/createTestEnvironment'

/**
 * Namespace having all test utils for convenience imports.
 */
export namespace TestUtils {
  // Factories
  export const createTestApp = createTestApp_
  export const createTestEnvironment = createTestEnvironment_

  // Middlewares
  export const defaultTestPreMiddlewares = defaultTestPreMiddlewares_
  export const mockUserMiddleware = mockUserMiddleware_

  // Fixtures
  export const createFixture = createFixture_
  export const createFixtures = createFixtures_

  // Utils
  export const request = request_
}
