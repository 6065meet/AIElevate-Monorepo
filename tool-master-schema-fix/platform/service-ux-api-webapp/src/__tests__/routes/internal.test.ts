import request from 'supertest'
import { createFixture } from '@/library-common-resources/testing/utils'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { TestUtils } from '@/src/lib/tests/TestUtils'

const internalRoutesFeatureFlag =
  'permanent-ux-ai-12497-enable-internal-endpoints'

describe('internal routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  const enableInternalRoutes = () => {
    testEnvironment.spies.launchDarklyClient
      .spyFor('getFeatureFlagsCache')
      .mockReturnValue(true)
  }

  const buildApp = (options?: {
    login?: (user: Express.User, callback: (err?: Error) => void) => void
    remoteAddress?: string
  }) =>
    TestUtils.createTestApp(testEnvironment, {
      expressCreateOptions: {
        preMiddlewares: [
          TestUtils.mockUserMiddleware({
            otherReqParams: {
              ...(options?.remoteAddress
                ? { socket: { remoteAddress: options.remoteAddress } }
                : {}),
              login:
                options?.login ||
                ((_user: Express.User, callback: (err?: Error) => void) => {
                  callback()
                })
            }
          })
        ]
      }
    }).expressApp

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  describe('feature flag gate', () => {
    it('returns 404 when internal routes feature flag is disabled', async () => {
      const app = buildApp()

      const response = await request(app)
        .post('/internal/users')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send(
          createFixture(UserDomain.validators.InternalUserCreateRequestSchema)
        )

      expect(response.status).toBe(404)
    })
  })

  describe('POST /internal/users', () => {
    it('creates an internal user', async () => {
      enableInternalRoutes()

      const app = buildApp()
      const requestBody = createFixture(
        UserDomain.validators.InternalUserCreateRequestSchema
      )
      const successResponse = createFixture(
        UserDomain.validators.UserSuccessResponseSchema
      )

      testEnvironment.spies.internalUserController
        .spyFor('createUser')
        .mockResolvedValue(successResponse)

      const response = await request(app)
        .post('/internal/users')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send(requestBody)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(successResponse)
      expect(
        testEnvironment.spies.internalUserController.spyFor('createUser')
      ).toHaveBeenCalledWith(
        requestBody,
        expect.objectContaining({
          requestId: 'test-req-id',
          userId: 'test-user-id'
        })
      )
    })
  })

  describe('PUT /internal/users/:email', () => {
    const email = 'internal.user@example.com'
    const validUpdateBody = {
      user: {
        name: 'Updated Internal User',
        active: true,
        roles: ['role_admin'],
        groups: ['group_a']
      }
    }

    it('updates an internal user by email', async () => {
      enableInternalRoutes()

      const app = buildApp()
      const successResponse = createFixture(
        UserDomain.validators.UserSuccessResponseSchema
      )

      testEnvironment.spies.internalUserController
        .spyFor('updateUserByEmail')
        .mockResolvedValue(successResponse)

      const response = await request(app)
        .put(`/internal/users/${email}`)
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send(validUpdateBody)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(successResponse)
      expect(
        testEnvironment.spies.internalUserController.spyFor('updateUserByEmail')
      ).toHaveBeenCalledWith(
        email,
        validUpdateBody,
        'test-req-id',
        'test-user-id'
      )
    })

    it('returns 400 when email is invalid in route params', async () => {
      enableInternalRoutes()

      const app = buildApp()

      const response = await request(app)
        .put('/internal/users/not-an-email')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send(validUpdateBody)

      expect(response.status).toBe(400)
      expect(
        testEnvironment.spies.internalUserController.spyFor('updateUserByEmail')
      ).not.toHaveBeenCalled()
    })

    it('returns 403 when target user is not internal', async () => {
      enableInternalRoutes()

      const app = buildApp()

      testEnvironment.spies.internalUserController
        .spyFor('updateUserByEmail')
        .mockResolvedValue(null)

      const response = await request(app)
        .put(`/internal/users/${email}`)
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send(validUpdateBody)

      expect(response.status).toBe(403)
      expect(response.body).toMatchObject({
        error: expect.any(String)
      })
    })
  })

  describe('DELETE /internal/users', () => {
    const validDeleteBody = {
      email: 'internal.user@example.com'
    }

    it('deletes an internal user by email', async () => {
      enableInternalRoutes()

      const app = buildApp()
      const successResponse = createFixture(
        UserDomain.validators.UserSuccessResponseSchema
      )

      testEnvironment.spies.internalUserController
        .spyFor('deleteUserByEmail')
        .mockResolvedValue(successResponse)

      const response = await request(app)
        .delete('/internal/users')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send(validDeleteBody)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(successResponse)
      expect(
        testEnvironment.spies.internalUserController.spyFor('deleteUserByEmail')
      ).toHaveBeenCalledWith(
        validDeleteBody.email,
        'test-req-id',
        'test-user-id'
      )
    })

    it('returns 400 for invalid email', async () => {
      enableInternalRoutes()

      const app = buildApp()

      const response = await request(app)
        .delete('/internal/users')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send({ email: 'invalid-email' })

      expect(response.status).toBe(400)
      expect(response.body).toMatchObject({
        error: expect.any(String)
      })
      expect(
        testEnvironment.spies.internalUserController.spyFor('deleteUserByEmail')
      ).not.toHaveBeenCalled()
    })

    it('returns 403 when user is not an internal user', async () => {
      enableInternalRoutes()

      const app = buildApp()

      testEnvironment.spies.internalUserController
        .spyFor('deleteUserByEmail')
        .mockResolvedValue(null)

      const response = await request(app)
        .delete('/internal/users')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send(validDeleteBody)

      expect(response.status).toBe(403)
      expect(response.body).toMatchObject({
        error: expect.any(String)
      })
    })
  })

  describe('POST /internal/auth/login', () => {
    const loginBody = {
      email: 'internal.user@example.com'
    }

    it('authenticates an internal user by email', async () => {
      enableInternalRoutes()

      const login = vi.fn((_: Express.User, callback: (err?: Error) => void) =>
        callback()
      )
      const app = buildApp({ login })
      const existingUser = createFixture(
        UserDomain.validators.UserGetResponseSchema
      )

      testEnvironment.spies.internalUserController
        .spyFor('getInternalUserForAuthentication')
        .mockResolvedValue(existingUser)

      const response = await request(app)
        .post('/internal/auth/login')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send(loginBody)

      expect(response.status).toBe(200)
      expect(response.body).toEqual({ success: true })
      expect(
        testEnvironment.spies.internalUserController.spyFor(
          'getInternalUserForAuthentication'
        )
      ).toHaveBeenCalledWith(loginBody.email, 'test-req-id', loginBody.email)
      expect(login).toHaveBeenCalled()
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalled()
    })

    it('returns 400 for invalid email format', async () => {
      enableInternalRoutes()

      const app = buildApp()

      const response = await request(app)
        .post('/internal/auth/login')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send({ email: 'not-an-email' })

      expect(response.status).toBe(400)
      expect(response.body).toMatchObject({
        error: expect.any(String)
      })
    })

    it('returns 403 when internal authentication fails', async () => {
      enableInternalRoutes()

      const app = buildApp()

      testEnvironment.spies.internalUserController
        .spyFor('getInternalUserForAuthentication')
        .mockResolvedValue(null)

      const response = await request(app)
        .post('/internal/auth/login')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send(loginBody)

      expect(response.status).toBe(403)
      expect(response.body).toMatchObject({
        error: expect.any(String)
      })
    })

    it('returns 403 when internal user email domain is not allowed', async () => {
      enableInternalRoutes()

      const app = buildApp()
      const existingUser = createFixture(
        UserDomain.validators.UserGetResponseSchema
      )

      testEnvironment.spies.internalUserController
        .spyFor('getInternalUserForAuthentication')
        .mockResolvedValue(existingUser)
      testEnvironment.spies.accessControlService
        .spyFor('isEmailDomainAllowed')
        .mockReturnValue(true)
        .mockReturnValueOnce(true)
        .mockReturnValueOnce(false)
      testEnvironment.spies.accessControlService
        .spyFor('isIpAllowed')
        .mockReturnValue(true)

      const response = await request(app)
        .post('/internal/auth/login')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send(loginBody)

      expect(response.status).toBe(403)
      expect(response.body).toMatchObject({
        error: 'Forbidden (email domain)'
      })
      expect(
        testEnvironment.spies.accessControlService.spyFor('isIpAllowed')
      ).toHaveBeenCalledTimes(1)
    })

    it('returns 403 when internal user IP is not allowed', async () => {
      enableInternalRoutes()

      const app = buildApp()
      const existingUser = createFixture(
        UserDomain.validators.UserGetResponseSchema
      )

      testEnvironment.spies.internalUserController
        .spyFor('getInternalUserForAuthentication')
        .mockResolvedValue(existingUser)
      testEnvironment.spies.accessControlService
        .spyFor('isEmailDomainAllowed')
        .mockReturnValue(true)
      testEnvironment.spies.accessControlService
        .spyFor('isIpAllowed')
        .mockReturnValue(true)
        .mockReturnValueOnce(true)
        .mockReturnValueOnce(false)

      const response = await request(app)
        .post('/internal/auth/login')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send(loginBody)

      expect(response.status).toBe(403)
      expect(response.body).toMatchObject({
        error: 'Forbidden (IP Address)'
      })
    })

    it('normalizes IPv4-mapped IPv6 before calling isIpAllowed', async () => {
      enableInternalRoutes()

      const app = buildApp({ remoteAddress: '::ffff:127.0.0.1' })
      const existingUser = createFixture(
        UserDomain.validators.UserGetResponseSchema
      )

      testEnvironment.spies.internalUserController
        .spyFor('getInternalUserForAuthentication')
        .mockResolvedValue(existingUser)
      testEnvironment.spies.accessControlService
        .spyFor('isEmailDomainAllowed')
        .mockReturnValue(true)
      testEnvironment.spies.accessControlService
        .spyFor('isIpAllowed')
        .mockReturnValue(true)

      const response = await request(app)
        .post('/internal/auth/login')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send(loginBody)

      expect(response.status).toBe(200)
      expect(
        testEnvironment.spies.accessControlService.spyFor('isIpAllowed')
      ).toHaveBeenCalledWith(expect.any(Array), '127.0.0.1')
    })
  })

  describe('feature flag middleware invocation', () => {
    it('checks the internal feature flag key', async () => {
      enableInternalRoutes()

      const app = buildApp()

      await request(app)
        .post('/internal/users')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send(
          createFixture(UserDomain.validators.InternalUserCreateRequestSchema)
        )

      expect(
        testEnvironment.spies.launchDarklyClient.spyFor('getFeatureFlagsCache')
      ).toHaveBeenCalledWith(internalRoutesFeatureFlag, false)
    })
  })
})
