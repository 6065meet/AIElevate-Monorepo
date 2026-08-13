import type { RequestHandler } from 'express'
import request from 'supertest'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('Auth Routes', () => {
  const testEnvironmentContainer = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironmentContainer.logger.level = 'silent'
    testEnvironmentContainer.mockClear()
  })

  describe('GET /auth/logout', () => {
    it('should logout user and return 204 status', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      const response = await request(expressApp)
        .get('/auth/logout')
        .set('x-request-id', 'test-req-id')

      expect(response.status).toBe(204)
    })
  })

  describe('POST /auth/request-magic-link', () => {
    it('should successfully send magic link for valid email', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      // Mock isInOnboardingFlow to return false for normal magic link flow
      testEnvironmentContainer.spies.productSetupService
        .spyFor('isInOnboardingFlow')
        .mockResolvedValue(false)

      testEnvironmentContainer.spies.magicLinkService
        .spyFor('sendMagicLink')
        .mockResolvedValue({
          success: true,
          message: 'Magic link sent successfully'
        })

      const response = await request(expressApp)
        .post('/auth/request-magic-link')
        .set('x-request-id', 'test-req-id')
        .send({ email: 'test@example.com' })

      expect(response.status).toBe(200)
      expect(response.body).toEqual({
        success: true,
        message: 'Magic link sent! Please check your email.'
      })

      expect(
        testEnvironmentContainer.spies.magicLinkService.spyFor('sendMagicLink')
      ).toHaveBeenCalledWith(
        'test@example.com',
        'test-req-id',
        '::ffff:127.0.0.1'
      )

      expect(
        testEnvironmentContainer.spies.logger.spyFor('info')
      ).toHaveBeenCalledWith({
        message: 'Magic link requested for test@example.com',
        requestId: 'test-req-id'
      })
    })

    it('should send onboarding email when in onboarding flow', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      // Mock isInOnboardingFlow to return true for onboarding flow
      testEnvironmentContainer.spies.productSetupService
        .spyFor('isInOnboardingFlow')
        .mockResolvedValue(true)

      testEnvironmentContainer.spies.onboardingManager
        .spyFor('magicLinkGrantAccess')
        .mockResolvedValue({
          success: true,
          message: 'Onboarding magic link sent successfully'
        })

      const response = await request(expressApp)
        .post('/auth/request-magic-link')
        .set('x-request-id', 'test-req-id')
        .send({ email: 'test@example.com' })

      expect(response.status).toBe(200)
      expect(response.body).toEqual({
        success: true,
        message: 'Onboarding Email Sent!'
      })

      expect(
        testEnvironmentContainer.spies.onboardingManager.spyFor(
          'magicLinkGrantAccess'
        )
      ).toHaveBeenCalledWith({ email: 'test@example.com' }, 'test-req-id')

      expect(
        testEnvironmentContainer.spies.logger.spyFor('info')
      ).toHaveBeenCalledWith({
        message: 'Onboarding magic link sent to test@example.com',
        requestId: 'test-req-id'
      })
    })

    it('should return 400 for invalid request body', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      const response = await request(expressApp)
        .post('/auth/request-magic-link')
        .set('x-request-id', 'test-req-id')
        .send({ invalidField: 'test' })

      expect(response.status).toBe(400)
      expect(response.body).toEqual({
        error: expect.stringContaining('Invalid'),
        success: false
      })
    })

    it('should return 400 for invalid email format', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      const response = await request(expressApp)
        .post('/auth/request-magic-link')
        .set('x-request-id', 'test-req-id')
        .send({ email: 'invalid-email' })

      expect(response.status).toBe(400)
      expect(response.body).toEqual({
        error: 'Invalid email format',
        success: false
      })
    })

    it('should return 403 for forbidden domains', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      // Mock isInOnboardingFlow to return false for normal magic link flow
      testEnvironmentContainer.spies.productSetupService
        .spyFor('isInOnboardingFlow')
        .mockResolvedValue(false)

      testEnvironmentContainer.spies.magicLinkService
        .spyFor('sendMagicLink')
        .mockResolvedValue({
          success: false,
          message: 'Forbidden domain'
        })

      const response = await request(expressApp)
        .post('/auth/request-magic-link')
        .set('x-request-id', 'test-req-id')
        .send({ email: 'test@example.com' })

      expect(response.status).toBe(403)
      expect(response.body).toEqual({
        success: false,
        error: 'Forbidden domain'
      })
    })

    it('should return 500 for service errors', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      // Mock isInOnboardingFlow to return false for normal magic link flow
      testEnvironmentContainer.spies.productSetupService
        .spyFor('isInOnboardingFlow')
        .mockResolvedValue(false)

      testEnvironmentContainer.spies.magicLinkService
        .spyFor('sendMagicLink')
        .mockResolvedValue({
          success: false,
          message: 'Service temporarily unavailable'
        })

      const response = await request(expressApp)
        .post('/auth/request-magic-link')
        .set('x-request-id', 'test-req-id')
        .send({ email: 'test@example.com' })

      expect(response.status).toBe(500)
      expect(response.body).toEqual({
        success: false,
        error: 'Failed to send magic link'
      })
    })

    it('should handle unexpected errors', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      // Mock isInOnboardingFlow to return false for normal magic link flow
      testEnvironmentContainer.spies.productSetupService
        .spyFor('isInOnboardingFlow')
        .mockResolvedValue(false)

      testEnvironmentContainer.spies.magicLinkService
        .spyFor('sendMagicLink')
        .mockRejectedValue(new Error('Unexpected error'))

      const response = await request(expressApp)
        .post('/auth/request-magic-link')
        .set('x-request-id', 'test-req-id')
        .send({ email: 'test@example.com' })

      expect(response.status).toBe(500)
      expect(response.body).toEqual({
        success: false,
        error: 'An unexpected error occurred'
      })

      expect(
        testEnvironmentContainer.spies.logger.spyFor('error')
      ).toHaveBeenCalledWith({
        message: 'Error in magic link request',
        metadata: {
          error: 'Unexpected error'
        }
      })
    })

    it('should handle onboarding flow errors', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      // Mock isInOnboardingFlow to return true for onboarding flow
      testEnvironmentContainer.spies.productSetupService
        .spyFor('isInOnboardingFlow')
        .mockResolvedValue(true)

      testEnvironmentContainer.spies.onboardingManager
        .spyFor('magicLinkGrantAccess')
        .mockRejectedValue(new Error('Onboarding error'))

      const response = await request(expressApp)
        .post('/auth/request-magic-link')
        .set('x-request-id', 'test-req-id')
        .send({ email: 'test@example.com' })

      expect(response.status).toBe(500)
      expect(response.body).toEqual({
        success: false,
        error: 'Failed to send onboarding email'
      })

      // Regular errors (non-CustomError) are not logged in the catch block
      expect(
        testEnvironmentContainer.spies.logger.spyFor('error')
      ).not.toHaveBeenCalled()
    })
  })

  describe('GET /auth/verify-magic-link', () => {
    it('should verify magic link with valid code', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      testEnvironmentContainer.spies.onboardingManager
        .spyFor('isOnboardingCompleted')
        .mockResolvedValue(true) // true = NOT in onboarding, take normal path

      const verifyCodeSpy = testEnvironmentContainer.spies.magicLinkService
        .spyFor('verifyCode')
        .mockReturnValue({
          email: 'test@example.com',
          expired: false
        })

      const createUserFromEmailSpy =
        testEnvironmentContainer.spies.magicLinkService
          .spyFor('createUserFromEmail')
          .mockResolvedValue({
            status: 'success',
            email: 'test@example.com'
          })

      const response = await request(expressApp)
        .get('/auth/verify-magic-link')
        .query({ code: 'valid-code' })
        .set('x-request-id', 'test-req-id')

      expect(response.status).toBe(302)
      expect(response.headers.location).toBe(
        testEnvironmentContainer.getEnvironment().appConfig
          .clientWebappRedirectUrl
      )

      expect(verifyCodeSpy).toHaveBeenCalledWith('valid-code')

      expect(createUserFromEmailSpy).toHaveBeenCalledWith(
        'test@example.com',
        'test-req-id'
      )
    })

    it('should verify magic link with valid token', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      testEnvironmentContainer.spies.magicLinkService
        .spyFor('verifyToken')
        .mockReturnValue({
          email: 'test@example.com'
        })

      testEnvironmentContainer.spies.magicLinkService
        .spyFor('createUserFromEmail')
        .mockResolvedValue({
          status: 'success',
          email: 'test@example.com'
        })

      const response = await request(expressApp)
        .get('/auth/verify-magic-link')
        .query({ token: 'valid-token' })
        .set('x-request-id', 'test-req-id')

      expect(response.status).toBe(302)
      expect(response.headers.location).toBe(
        testEnvironmentContainer.getEnvironment().appConfig
          .clientWebappRedirectUrl
      )

      expect(
        testEnvironmentContainer.spies.magicLinkService.spyFor('verifyToken')
      ).toHaveBeenCalledWith('valid-token')
    })

    it('should handle invalid code', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      testEnvironmentContainer.spies.magicLinkService
        .spyFor('verifyCode')
        .mockReturnValue(null)

      const response = await request(expressApp)
        .get('/auth/verify-magic-link')
        .query({ code: 'invalid-code' })
        .set('x-request-id', 'test-req-id')

      expect(response.status).toBe(302)
      expect(response.headers.location).toBe(
        `${testEnvironmentContainer.getEnvironment().appConfig.clientWebappRedirectUrl}?error=email_invalid_code`
      )
    })

    it('should handle expired code', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      testEnvironmentContainer.spies.magicLinkService
        .spyFor('verifyCode')
        .mockReturnValue({
          email: 'test@example.com',
          expired: true
        })

      const response = await request(expressApp)
        .get('/auth/verify-magic-link')
        .query({ code: 'expired-code' })
        .set('x-request-id', 'test-req-id')

      expect(response.status).toBe(302)
      expect(response.headers.location).toBe(
        `${testEnvironmentContainer.getEnvironment().appConfig.clientWebappRedirectUrl}?error=email_expired_code`
      )
    })

    it('should handle missing token and code', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      const response = await request(expressApp)
        .get('/auth/verify-magic-link')
        .set('x-request-id', 'test-req-id')

      expect(response.status).toBe(302)
      expect(response.headers.location).toBe(
        `${testEnvironmentContainer.getEnvironment().appConfig.clientWebappRedirectUrl}?error=email_missing_token_code`
      )
    })

    it('should handle invalid token', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      testEnvironmentContainer.spies.magicLinkService
        .spyFor('verifyToken')
        .mockReturnValue(null)

      const response = await request(expressApp)
        .get('/auth/verify-magic-link')
        .query({ token: 'invalid-token' })
        .set('x-request-id', 'test-req-id')

      expect(response.status).toBe(302)
      expect(response.headers.location).toBe(
        `${testEnvironmentContainer.getEnvironment().appConfig.clientWebappRedirectUrl}?error=email_invalid_token`
      )
    })

    it('should handle user creation failure', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      testEnvironmentContainer.spies.magicLinkService
        .spyFor('verifyToken')
        .mockReturnValue({
          email: 'test@example.com'
        })

      testEnvironmentContainer.spies.magicLinkService
        .spyFor('createUserFromEmail')
        .mockResolvedValue({
          status: 'failure',
          error: 'User creation failed'
        })

      const response = await request(expressApp)
        .get('/auth/verify-magic-link')
        .query({ token: 'valid-token' })
        .set('x-request-id', 'test-req-id')

      expect(response.status).toBe(302)
      expect(response.headers.location).toContain('error=')
    })

    it('should handle login errors', async () => {
      const expressApp = TestUtils.createTestApp(testEnvironmentContainer, {
        expressCreateOptions: {
          preMiddlewares: [
            (req, res, next) => {
              Object.assign(req, {
                login: jest.fn((user, callback) =>
                  callback(new Error('Login failed'))
                )
              })
              next()
            }
          ]
        }
      }).expressApp

      testEnvironmentContainer.spies.magicLinkService
        .spyFor('verifyToken')
        .mockReturnValue({
          email: 'test@example.com'
        })

      testEnvironmentContainer.spies.magicLinkService
        .spyFor('createUserFromEmail')
        .mockResolvedValue({
          status: 'success',
          email: 'test@example.com'
        })

      const response = await request(expressApp)
        .get('/auth/verify-magic-link')
        .query({ token: 'valid-token' })
        .set('x-request-id', 'test-req-id')

      expect(response.status).toBe(302)
      expect(response.headers.location).toBe(
        `${testEnvironmentContainer.getEnvironment().appConfig.clientWebappRedirectUrl}?error=email_generic_error`
      )
    })
  })

  describe('GET /auth/:type(microsoft|email)', () => {
    it('should get microsoft configuration successfully', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      const mockConfig = {
        active: true,
        properties: { clientId: 'test-client-id' }
      }

      testEnvironmentContainer.spies.authHelperService
        .spyFor('getConfig')
        .mockResolvedValue(mockConfig)

      const response = await request(expressApp)
        .get('/auth/microsoft')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(response.status).toBe(200)
      expect(response.body).toEqual(mockConfig)

      expect(
        testEnvironmentContainer.spies.authHelperService.spyFor('getConfig')
      ).toHaveBeenCalledWith('microsoft', 'test-req-id', 'test@example.com')
    })

    it('should get email configuration successfully', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      const mockConfig = { active: true, properties: { linkExpiry: 900 } }

      testEnvironmentContainer.spies.authHelperService
        .spyFor('getConfig')
        .mockResolvedValue(mockConfig)

      const response = await request(expressApp)
        .get('/auth/email')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(response.status).toBe(200)
      expect(response.body).toEqual(mockConfig)

      expect(
        testEnvironmentContainer.spies.authHelperService.spyFor('getConfig')
      ).toHaveBeenCalledWith('email', 'test-req-id', 'test@example.com')
    })

    it('should handle service errors', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      testEnvironmentContainer.spies.authHelperService
        .spyFor('getConfig')
        .mockRejectedValue(new Error('Service error'))

      const response = await request(expressApp)
        .get('/auth/microsoft')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(response.status).toBe(500)
      expect(response.body).toMatchObject({
        error: 'Service error'
      })

      // Check only the latest (final) error log
      expect(
        testEnvironmentContainer.spies.logger.spyFor('error')
      ).toHaveBeenLastCalledWith({
        message: 'Service error',
        metadata: {
          duration: expect.any(String),
          exceptionMessage: 'Service error',
          method: 'GET',
          route: '/microsoft'
        },
        requestId: 'test-req-id',
        userId: 'test@example.com'
      })
    })
  })

  describe('PUT /auth/:type(microsoft|email)', () => {
    it('should update microsoft configuration successfully', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      const mockResponse = {
        message: 'Configuration updated successfully'
      }

      const updateConfigSpy = testEnvironmentContainer.spies.authHelperService
        .spyFor('updateConfig')
        .mockResolvedValue(mockResponse)

      const requestBody = {
        name: 'Updated Microsoft Config',
        active: true,
        description: 'Updated description'
      }

      const response = await request(expressApp)
        .put('/auth/microsoft')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(requestBody)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(mockResponse)
      expect(updateConfigSpy).toHaveBeenCalledWith(
        'microsoft',
        requestBody,
        'test-req-id',
        'test@example.com'
      )
    })

    it('should update email configuration successfully', async () => {
      const expressApp = TestUtils.createTestApp(
        testEnvironmentContainer
      ).expressApp

      const mockResponse = {
        message: 'Configuration updated successfully'
      }

      const updateConfigSpy = testEnvironmentContainer.spies.authHelperService
        .spyFor('updateConfig')
        .mockResolvedValue(mockResponse)

      const requestBody = {
        name: 'Updated Email Config',
        active: true,
        link_expiry_time: 1800
      }

      const response = await request(expressApp)
        .put('/auth/email')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(requestBody)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(mockResponse)
      expect(updateConfigSpy).toHaveBeenCalledWith(
        'email',
        requestBody,
        'test-req-id',
        'test@example.com'
      )
    })
  })

  describe('OpenID Routes', () => {
    beforeEach(() => {
      testEnvironmentContainer.spies.passport
        .spyFor('authenticate')
        .mockImplementation((): RequestHandler => {
          return (_req, _res, next) => {
            next()
          }
        })
    })

    describe('GET /auth/openid', () => {
      it('should redirect authenticated users to client webapp', async () => {
        const expressApp = TestUtils.createTestApp(testEnvironmentContainer, {
          expressCreateOptions: {
            preMiddlewares: [
              (req, res, next) => {
                // Mock authenticated user
                Object.assign(req, { isAuthenticated: () => true })
                next()
              }
            ]
          }
        }).expressApp

        const response = await request(expressApp).get('/auth/openid')

        expect(response.status).toBe(302)
        expect(response.headers.location).toBe(
          testEnvironmentContainer.getEnvironment().appConfig
            .clientWebappRedirectUrl
        )
      })

      it('should proceed to passport authentication for unauthenticated users', async () => {
        const expressApp = TestUtils.createTestApp(
          testEnvironmentContainer
        ).expressApp

        // Mock passport authenticate to simulate the redirect to OAuth provider
        testEnvironmentContainer.spies.passport
          .spyFor('authenticate')
          .mockImplementation(() => {
            return (req: any, res: any, next: any) => {
              res.redirect('https://login.microsoftonline.com/oauth2/authorize')
            }
          })

        const response = await request(expressApp).get('/auth/openid')

        // Should not redirect immediately (unauthenticated path)
        // The actual redirect would be handled by passport middleware
        expect(response.status).toBe(302)
      })
    })

    describe('GET /auth/openid/return', () => {
      it('should handle authentication errors by redirecting with error message', async () => {
        const expressApp = TestUtils.createTestApp(
          testEnvironmentContainer
        ).expressApp

        const testError = new Error('Authentication failed')

        testEnvironmentContainer.spies.passport
          .spyFor('authenticate')
          // Use `any` as passport.authenticate as dual signature which disturbs inference
          .mockImplementation((strategy, callback: any): RequestHandler => {
            return (req, res, next) => {
              if (typeof callback === 'function') {
                callback(testError, null)
                return
              }

              next()
            }
          })

        const response = await request(expressApp).get('/auth/openid/return')

        expect(response.status).toBe(302)
        expect(response.headers.location).toBe(
          `${testEnvironmentContainer.getEnvironment().appConfig.clientWebappRedirectUrl}?error=${encodeURIComponent(testError.message)}`
        )
      })

      it('should redirect to webapp when no user is returned', async () => {
        const expressApp = TestUtils.createTestApp(
          testEnvironmentContainer
        ).expressApp

        testEnvironmentContainer.spies.passport
          .spyFor('authenticate')
          // Use `any` as passport.authenticate as dual signature which disturbs inference
          .mockImplementation((strategy, callback: any): RequestHandler => {
            return (req, res, next) => {
              if (typeof callback === 'function') {
                callback(null, false, null)
                return
              }

              next()
            }
          })

        const response = await request(expressApp).get('/auth/openid/return')

        expect(response.status).toBe(302)
        expect(response.headers.location).toBe(
          testEnvironmentContainer.getEnvironment().appConfig
            .clientWebappRedirectUrl
        )
      })

      it('should login user and redirect on successful authentication', async () => {
        const expressApp = TestUtils.createTestApp(
          testEnvironmentContainer
        ).expressApp

        const mockUser = { id: 'user-123', email: 'test@example.com' }

        testEnvironmentContainer.spies.passport
          .spyFor('authenticate')
          // Use `any` as passport.authenticate as dual signature which disturbs inference
          .mockImplementation((strategy, callback: any): RequestHandler => {
            return (req: any, res: any, next: any) => {
              if (typeof callback === 'function') {
                callback(null, mockUser, null)
                return
              }

              next()
            }
          })

        const response = await request(expressApp).get('/auth/openid/return')

        expect(response.status).toBe(302)
        expect(response.headers.location).toBe(
          testEnvironmentContainer.getEnvironment().appConfig
            .clientWebappRedirectUrl
        )
      })
    })
  })
})
