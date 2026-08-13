import type { Express, NextFunction, Request, Response } from 'express'
import { userRole } from '@/library-common-resources/schemas/users/entities/user_role'
import { deepMerge } from '@/library-common-resources/utils/mergers/deepMerge'
import { App, type ExpressCreationOptions } from '@/src/App'
import type { TestEnvironmentContainer } from '@/src/environment/TestEnvironmentContainer'

export const defaultTestPreMiddlewares: ExpressCreationOptions['preMiddlewares'] =
  [mockUserMiddleware()]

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
    // Disable trust proxy for tests to limit noise
    trustProxy: false,
    preMiddlewares: defaultTestPreMiddlewares,
    ...options?.expressCreateOptions
  }

  const { expressApp } = new App(testEnvironmentContainer).create(
    expressCreateOptions
  )

  return { expressApp, testEnvironmentContainer }
}

/**
 * Mock the authenticated user.
 *
 * Usage:
 *
 */
export function mockUserMiddleware(params?: {
  isAuthenticated?: boolean
  partialUser?: Partial<Express.User['user']>
  otherReqParams?: Record<string, any>
}) {
  const mockedUser = deepMerge(
    [
      {
        name: 'Test User',
        email: 'test@example.com',
        roles: [userRole.enum.role_admin],
        active: true,
        createdAt: new Date().toISOString(),
        lastSignIn: new Date().toISOString()
      } satisfies Express.User['user'],
      params?.partialUser
    ],
    { concatArray: false }
  )

  const isAuthenticated = params?.isAuthenticated ?? true

  return (req: Request, res: Response, next: NextFunction) => {
    Object.assign(req, {
      isAuthenticated: () => isAuthenticated,
      user: {
        user: mockedUser
      },
      ...params?.otherReqParams
    })

    next()
  }
}
