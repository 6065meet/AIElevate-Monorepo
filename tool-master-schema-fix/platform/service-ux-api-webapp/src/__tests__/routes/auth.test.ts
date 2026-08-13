import request from 'supertest'
import { ForbiddenError } from '@/library-common-resources/errors/exceptions'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('auth routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  const requestHeaders = {
    'x-request-id': 'test-req-id',
    'x-user-id': 'test-user-id'
  }

  const buildApp = () => TestUtils.createTestApp(testEnvironment).expressApp

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  describe('GET /auth/logout', () => {
    it('returns 204 when logout succeeds', async () => {
      testEnvironment.spies.authController
        .spyFor('logout')
        .mockResolvedValue(undefined)

      const app = buildApp()
      const response = await request(app)
        .get('/auth/logout')
        .set(requestHeaders)

      expect(response.status).toBe(204)
      expect(
        testEnvironment.spies.authController.spyFor('logout')
      ).toHaveBeenCalled()
    })
  })

  describe('POST /auth/request-magic-link', () => {
    it('runs passport session middleware for auth request-magic-link path', async () => {
      let sessionMiddlewareInvoked = false

      testEnvironment.spies.passport
        .spyFor('session')
        .mockReturnValue((_req: any, _res: any, next: any) => {
          sessionMiddlewareInvoked = true
          next()
        })

      const requestBody = TestUtils.createFixture(
        LoginDomain.validators.MagicLinkEmailCreateRequestSchema
      )
      const successResponse = TestUtils.createFixture(
        LoginDomain.validators.MagicLinkEmailCreateResponseSchema
      )

      testEnvironment.spies.authController
        .spyFor('requestMagicLink')
        .mockResolvedValue(successResponse)

      const app = buildApp()
      const response = await request(app)
        .post('/auth/request-magic-link')
        .set(requestHeaders)
        .send(requestBody)

      expect(response.status).toBe(200)
      expect(sessionMiddlewareInvoked).toBe(true)
    })

    it('returns 200 when magic link request succeeds', async () => {
      const requestBody = TestUtils.createFixture(
        LoginDomain.validators.MagicLinkEmailCreateRequestSchema
      )
      const successResponse = TestUtils.createFixture(
        LoginDomain.validators.MagicLinkEmailCreateResponseSchema
      )

      testEnvironment.spies.authController
        .spyFor('requestMagicLink')
        .mockResolvedValue(successResponse)

      const app = buildApp()
      const response = await request(app)
        .post('/auth/request-magic-link')
        .set(requestHeaders)
        .send(requestBody)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(successResponse)
      expect(
        testEnvironment.spies.authController.spyFor('requestMagicLink')
      ).toHaveBeenCalledWith(expect.any(Object), requestBody, 'test-req-id')
    })

    it('returns 403 when magic link request is forbidden', async () => {
      const requestBody = TestUtils.createFixture(
        LoginDomain.validators.MagicLinkEmailCreateRequestSchema
      )

      testEnvironment.spies.authController
        .spyFor('requestMagicLink')
        .mockRejectedValue(new ForbiddenError('Forbidden (email domain)'))

      const app = buildApp()
      const response = await request(app)
        .post('/auth/request-magic-link')
        .set(requestHeaders)
        .send(requestBody)

      expect(response.status).toBe(403)
      expect(response.body.error).toContain('Forbidden (email domain)')
    })
  })

  describe('GET /auth/verify-magic-link', () => {
    it('redirects to the controller-provided URL for code verification flow', async () => {
      const redirectUrl = 'http://localhost:4200/app?from=code'

      testEnvironment.spies.authController
        .spyFor('verifyMagicLink')
        .mockResolvedValueOnce(redirectUrl)

      const app = buildApp()
      const response = await request(app)
        .get('/auth/verify-magic-link')
        .set(requestHeaders)
        .query({ code: '123456' })

      expect(response.status).toBe(302)
      expect(response.headers.location).toBe(redirectUrl)
      expect(
        testEnvironment.spies.authController.spyFor('verifyMagicLink')
      ).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ code: '123456' }),
        'test-req-id'
      )
    })

    it('passes token query through controller and redirects to returned URL', async () => {
      const redirectUrl = 'http://localhost:4200/app?from=token'

      testEnvironment.spies.authController
        .spyFor('verifyMagicLink')
        .mockResolvedValueOnce(redirectUrl)

      const app = buildApp()

      const response = await request(app)
        .get('/auth/verify-magic-link')
        .set(requestHeaders)
        .query({ token: 'test-token' })

      expect(response.status).toBe(302)
      expect(response.headers.location).toBe(redirectUrl)
      expect(
        testEnvironment.spies.authController.spyFor('verifyMagicLink')
      ).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ token: 'test-token' }),
        'test-req-id'
      )
    })
  })

  describe('GET /auth/:type', () => {
    it('returns auth config for the selected type', async () => {
      const configResponse = TestUtils.createFixture(
        LoginDomain.validators.AuthenticationConfigSchema
      )

      testEnvironment.spies.authHelperService
        .spyFor('getConfig')
        .mockResolvedValue(configResponse)

      const app = buildApp()
      const response = await request(app).get('/auth/email').set(requestHeaders)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(configResponse)
      expect(
        testEnvironment.spies.authHelperService.spyFor('getConfig')
      ).toHaveBeenCalledWith('email', 'test-req-id', 'test-user-id')
    })
  })

  describe('PUT /auth/:type', () => {
    it('updates auth config for the selected type', async () => {
      const requestBody = {
        active: true
      } satisfies LoginDomain.AuthenticationConfigurationUpdateRequest
      const updateResponse = TestUtils.createFixture(
        CommonDomain.validators.ServiceAiDataCreateOrUpdateResponseSchema
      )

      testEnvironment.spies.authHelperService
        .spyFor('updateConfig')
        .mockResolvedValue(updateResponse)

      const app = buildApp()
      const response = await request(app)
        .put('/auth/email')
        .set(requestHeaders)
        .send(requestBody)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(updateResponse)
      expect(
        testEnvironment.spies.authHelperService.spyFor('updateConfig')
      ).toHaveBeenCalledWith(
        'email',
        requestBody,
        'test-req-id',
        'test-user-id'
      )
    })
  })

  describe('GET /auth/openid', () => {
    it('redirects immediately when user is already authenticated', async () => {
      const redirectUrl = 'http://localhost:4200'

      testEnvironment.spies.authController
        .spyFor('getOpenIdRedirectIfAuthenticated')
        .mockReturnValue(redirectUrl)

      const app = buildApp()
      const response = await request(app)
        .get('/auth/openid')
        .set(requestHeaders)

      expect(response.status).toBe(302)
      expect(response.headers.location).toBe(redirectUrl)
      expect(
        testEnvironment.spies.authController.spyFor('startOpenIdAuthentication')
      ).not.toHaveBeenCalled()
    })

    it('redirects to the controller-provided URL when Entra setup cannot start', async () => {
      const redirectUrl = 'http://localhost:4200/login?error=microsoft'

      testEnvironment.spies.authController
        .spyFor('getOpenIdRedirectIfAuthenticated')
        .mockReturnValue(null)
      testEnvironment.spies.authController
        .spyFor('startOpenIdAuthentication')
        .mockResolvedValue(redirectUrl)

      const app = buildApp()
      const response = await request(app)
        .get('/auth/openid')
        .set(requestHeaders)

      expect(response.status).toBe(302)
      expect(response.headers.location).toBe(redirectUrl)
    })
  })

  describe('POST /auth/entraid', () => {
    it('stores Entra credentials through the auth controller', async () => {
      const requestBody = TestUtils.createFixture(
        LoginDomain.validators.EntraIdConfigUpsertRequestSchema
      )
      const successResponse = TestUtils.createFixture(
        LoginDomain.validators.EntraIdConfigUpsertResponseSchema
      )

      testEnvironment.spies.authController
        .spyFor('storeEntraIdConfig')
        .mockResolvedValue(successResponse)

      const app = buildApp()
      const response = await request(app)
        .post('/auth/entraid')
        .set(requestHeaders)
        .send(requestBody)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(successResponse)
      expect(
        testEnvironment.spies.authController.spyFor('storeEntraIdConfig')
      ).toHaveBeenCalledWith(requestBody, 'test-req-id', 'test-user-id')
    })
  })

  describe('GET /auth/openid/return', () => {
    it('redirects to callback URL resolved by controller', async () => {
      const redirectUrl = 'http://localhost:4200/auth-complete'

      testEnvironment.spies.authController
        .spyFor('handleOpenIdReturn')
        .mockResolvedValue(redirectUrl)

      const app = buildApp()
      const response = await request(app)
        .get('/auth/openid/return')
        .set(requestHeaders)

      expect(response.status).toBe(302)
      expect(response.headers.location).toBe(redirectUrl)
      expect(
        testEnvironment.spies.authController.spyFor('handleOpenIdReturn')
      ).toHaveBeenCalled()
    })
  })
})
