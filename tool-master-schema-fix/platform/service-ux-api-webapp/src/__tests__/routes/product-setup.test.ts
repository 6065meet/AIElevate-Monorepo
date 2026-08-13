import request from 'supertest'
import {
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { createFixture } from '@/library-common-resources/testing/utils'
import { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('product-setup routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  const enableOnboardingV2FeatureFlag = (defaultVersion = 2) => {
    testEnvironment.spies.launchDarklyClient
      .spyFor('getFeatureFlagsCache')
      .mockImplementation((key, defaultValue) => {
        if (key === 'release-ux-ai-12884-onboarding-version') {
          return {
            versions: [
              { value: 1, enabled: true },
              { value: 2, enabled: true }
            ],
            defaultVersion
          } as typeof defaultValue
        }

        return defaultValue
      })
  }

  beforeEach(() => {
    testEnvironment.mockClear()
    testEnvironment.setAppConfig({
      apiWebappKey: 'recovery-key',
      nodeEnv: 'staging'
    })
  })

  describe('GET /product-setup/status', () => {
    it('returns 404 when onboarding feature flag is disabled', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app).get('/product-setup/status')

      expect(res.status).toBe(404)
    })

    it('returns status payload when onboarding feature flag is enabled', async () => {
      const statusResponse = createFixture(
        ProductSetupDomain.validators.ProductSetupStatusResponseSchema
      )

      enableOnboardingV2FeatureFlag()

      testEnvironment.spies.productSetupController
        .spyFor('status')
        .mockResolvedValue(statusResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .get('/product-setup/status')
        .set('x-request-id', 'test-req-id')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(statusResponse)
      expect(
        testEnvironment.spies.productSetupController.spyFor('status')
      ).toHaveBeenCalledWith('test-req-id')
    })

    it('returns status payload when onboarding version 2 is enabled but not default', async () => {
      const statusResponse = createFixture(
        ProductSetupDomain.validators.ProductSetupStatusResponseSchema
      )

      enableOnboardingV2FeatureFlag(1)

      testEnvironment.spies.productSetupController
        .spyFor('status')
        .mockResolvedValue(statusResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .get('/product-setup/status')
        .set('x-request-id', 'test-req-id')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(statusResponse)
      expect(
        testEnvironment.spies.productSetupController.spyFor('status')
      ).toHaveBeenCalledWith('test-req-id')
    })
  })

  describe('GET /product-setup/config', () => {
    it('returns 404 when onboarding feature flag is disabled', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .get('/product-setup/config')
        .set('x-request-id', 'test-req-id')

      expect(res.status).toBe(404)
    })

    it('returns config when onboarding user has an onboarding session', async () => {
      testEnvironment.setAppConfig({ nodeEnv: 'local' })
      enableOnboardingV2FeatureFlag()

      const configResponse = createFixture(
        ProductSetupDomain.validators.ProductSetupConfigResponseSchema
      )

      testEnvironment.spies.productSetupController
        .spyFor('verifySetupMagicLink')
        .mockImplementation(async (req: any) => {
          await new Promise<void>((resolve, reject) => {
            req.login(
              { email: 'setup-admin@ailevate.com' },
              (loginErr: any) => {
                if (loginErr) {
                  reject(loginErr)
                  return
                }

                req.session.save((saveErr: any) => {
                  if (saveErr) {
                    reject(saveErr)
                    return
                  }

                  resolve()
                })
              }
            )
          })

          return testEnvironment.appConfig.clientWebappRedirectUrl
        })

      testEnvironment.spies.productSetupController
        .spyFor('config')
        .mockResolvedValue(configResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const agent = request.agent(app)

      await agent
        .get('/product-setup/verify-magic-link')
        .set('x-request-id', 'test-req-id')
        .query({ token: 'token-123' })

      const res = await agent
        .get('/product-setup/config')
        .set('x-request-id', 'test-req-id')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(configResponse)
      expect(
        testEnvironment.spies.productSetupController.spyFor('config')
      ).toHaveBeenCalledWith('test-req-id')
    })

    it('returns validation error meta when controller rejects with upstream payload', async () => {
      testEnvironment.setAppConfig({ nodeEnv: 'local' })
      enableOnboardingV2FeatureFlag()

      testEnvironment.spies.productSetupController
        .spyFor('verifySetupMagicLink')
        .mockImplementation(async (req: any) => {
          await new Promise<void>((resolve, reject) => {
            req.login(
              { email: 'setup-admin@ailevate.com' },
              (loginErr: any) => {
                if (loginErr) {
                  reject(loginErr)
                  return
                }

                req.session.save((saveErr: any) => {
                  if (saveErr) {
                    reject(saveErr)
                    return
                  }

                  resolve()
                })
              }
            )
          })

          return testEnvironment.appConfig.clientWebappRedirectUrl
        })

      testEnvironment.spies.productSetupController
        .spyFor('config')
        .mockRejectedValue(
          new ValidationError('Host is invalid', undefined, {
            upstreamPayload:
              '{"detail":"Host is invalid","data_api":{"host":["This field is required"]}}'
          })
        )

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const agent = request.agent(app)

      await agent
        .get('/product-setup/verify-magic-link')
        .set('x-request-id', 'test-req-id')
        .query({ token: 'token-123' })

      const res = await agent
        .get('/product-setup/config')
        .set('x-request-id', 'test-req-id')

      expect(res.status).toBe(400)
      expect(res.body).toEqual({
        type: 'ValidationError',
        error: 'Host is invalid',
        meta: {
          upstreamPayload:
            '{"detail":"Host is invalid","data_api":{"host":["This field is required"]}}'
        }
      })
    })
  })

  describe('GET /product-setup/profile', () => {
    it('returns 404 when onboarding feature flag is disabled', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app).get('/product-setup/profile')

      expect(res.status).toBe(404)
    })

    it('returns null when onboarding user is not authenticated', async () => {
      enableOnboardingV2FeatureFlag()

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .get('/product-setup/profile')
        .set('x-request-id', 'test-req-id')

      expect(res.status).toBe(200)
      expect(res.headers['content-type']).toContain('application/json')
      expect(res.body).toBeNull()
    })

    it('returns onboarding session profile when authenticated in onboarding flow', async () => {
      enableOnboardingV2FeatureFlag()
      testEnvironment.setAppConfig({ nodeEnv: 'local' })

      testEnvironment.spies.productSetupController
        .spyFor('verifySetupMagicLink')
        .mockImplementation(async (req: any) => {
          await new Promise<void>((resolve, reject) => {
            req.login(
              { email: 'setup-admin@ailevate.com' },
              (loginErr: any) => {
                if (loginErr) {
                  reject(loginErr)
                  return
                }

                req.session.save((saveErr: any) => {
                  if (saveErr) {
                    reject(saveErr)
                    return
                  }

                  resolve()
                })
              }
            )
          })

          return testEnvironment.appConfig.clientWebappRedirectUrl
        })

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const agent = request.agent(app)

      const loginRes = await agent
        .get('/product-setup/verify-magic-link')
        .set('x-request-id', 'test-req-id')
        .query({ token: 'token-123' })

      expect(loginRes.status).toBe(302)

      const profileRes = await agent
        .get('/product-setup/profile')
        .set('x-request-id', 'test-req-id')

      expect(profileRes.status).toBe(200)
      expect(profileRes.headers['content-type']).toContain('application/json')
      expect(profileRes.body).toEqual({
        user: {
          email: 'setup-admin@ailevate.com'
        }
      })
    })
  })

  describe('GET /product-setup/logout', () => {
    it('returns 404 when onboarding feature flag is disabled', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app).get('/product-setup/logout')

      expect(res.status).toBe(404)
    })

    it('logs out onboarding session when onboarding feature flag is enabled', async () => {
      enableOnboardingV2FeatureFlag()

      testEnvironment.spies.productSetupController
        .spyFor('logoutOnboardingSession')
        .mockResolvedValue(undefined)

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .get('/product-setup/logout')
        .set('x-request-id', 'test-req-id')

      expect(res.status).toBe(204)
      expect(
        testEnvironment.spies.productSetupController.spyFor(
          'logoutOnboardingSession'
        )
      ).toHaveBeenCalled()
    })
  })

  describe('GET /product-setup/admin-email', () => {
    it('returns null when no admin email is configured yet', async () => {
      enableOnboardingV2FeatureFlag()

      testEnvironment.spies.dataService
        .spyFor('getKeyValue')
        .mockRejectedValue(new NotFoundError('Not found'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .get('/product-setup/admin-email')
        .set('x-request-id', 'test-req-id')

      expect(res.status).toBe(200)
      expect(res.body).toEqual({ admin_email: null })
      expect(
        testEnvironment.spies.dataService.spyFor('getKeyValue')
      ).toHaveBeenCalledWith('es-admin-email', 'test-req-id')
    })
  })

  describe('POST /product-setup/config/test', () => {
    it('tests onboarding configuration when onboarding feature flag is enabled', async () => {
      const body = createFixture(
        ProductSetupDomain.validators.ProductSetupRequestSchema
      )
      const response = createFixture(
        ProductSetupDomain.validators.ProductSetupResponseSchema
      )

      enableOnboardingV2FeatureFlag()

      testEnvironment.spies.productSetupController
        .spyFor('testRecoveryElasticSearchConnection')
        .mockResolvedValue(response)

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .post('/product-setup/config/test')
        .set('x-request-id', 'test-req-id')
        .send(body)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.productSetupController.spyFor(
          'testRecoveryElasticSearchConnection'
        )
      ).toHaveBeenCalledWith(body, 'test-req-id')
    })
  })

  describe('POST /product-setup/config/apply', () => {
    it('applies onboarding configuration when onboarding feature flag is enabled', async () => {
      const body = createFixture(
        ProductSetupDomain.validators.ProductSetupRequestSchema
      )
      const response = createFixture(
        ProductSetupDomain.validators.ProductSetupResponseSchema
      )

      enableOnboardingV2FeatureFlag()

      testEnvironment.spies.productSetupController
        .spyFor('applyConfiguration')
        .mockResolvedValue(response)

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .post('/product-setup/config/apply')
        .set('x-request-id', 'test-req-id')
        .send(body)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.productSetupController.spyFor(
          'applyConfiguration'
        )
      ).toHaveBeenCalledWith(body, 'test-req-id')
    })
  })

  describe('POST /product-setup/request-magic-link', () => {
    it('returns 404 for /product-setup/admin-email when onboarding feature flag is disabled', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .post('/product-setup/admin-email')
        .set('x-request-id', 'test-req-id')
        .send({ admin_email: 'setup-admin@ailevate.com' })

      expect(res.status).toBe(404)
    })

    it('stores onboarding admin email when onboarding feature flag is enabled', async () => {
      const response = createFixture(
        ProductSetupDomain.validators.ProductSetupResponseSchema
      )
      const body = { admin_email: 'setup-admin@ailevate.com' }

      enableOnboardingV2FeatureFlag()

      testEnvironment.spies.productSetupController
        .spyFor('saveSetupAdminEmail')
        .mockResolvedValue(response)

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .post('/product-setup/admin-email')
        .set('x-request-id', 'test-req-id')
        .send(body)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.productSetupController.spyFor(
          'saveSetupAdminEmail'
        )
      ).toHaveBeenCalledWith(body, 'test-req-id')
    })

    it('returns 400 for invalid admin email payload', async () => {
      enableOnboardingV2FeatureFlag()

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .post('/product-setup/admin-email')
        .set('x-request-id', 'test-req-id')
        .send({ admin_email: 'not-an-email' })

      expect(res.status).toBe(400)
      expect(
        testEnvironment.spies.productSetupController.spyFor(
          'saveSetupAdminEmail'
        )
      ).not.toHaveBeenCalled()
    })

    it('returns 400 when admin email is already configured', async () => {
      enableOnboardingV2FeatureFlag()

      testEnvironment.spies.productSetupController
        .spyFor('saveSetupAdminEmail')
        .mockRejectedValue(
          new ValidationError(
            'Admin email is already configured and cannot be overwritten'
          )
        )

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .post('/product-setup/admin-email')
        .set('x-request-id', 'test-req-id')
        .send({ admin_email: 'setup-admin@ailevate.com' })

      expect(res.status).toBe(400)
    })

    it('returns 404 when onboarding feature flag is disabled', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .post('/product-setup/request-magic-link')
        .set('x-request-id', 'test-req-id')

      expect(res.status).toBe(404)
    })

    it('requests setup magic link when onboarding feature flag is enabled', async () => {
      const response = createFixture(
        LoginDomain.validators.MagicLinkEmailCreateResponseSchema
      )

      enableOnboardingV2FeatureFlag()

      testEnvironment.spies.productSetupController
        .spyFor('requestSetupMagicLink')
        .mockResolvedValue(response)

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .post('/product-setup/request-magic-link')
        .set('x-request-id', 'test-req-id')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.productSetupController.spyFor(
          'requestSetupMagicLink'
        )
      ).toHaveBeenCalledWith('test-req-id')
    })
  })

  describe('POST /product-setup/admin-user', () => {
    it('returns 404 when onboarding feature flag is disabled', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .post('/product-setup/admin-user')
        .set('x-request-id', 'test-req-id')
        .send({ admin_email: 'setup-admin@ailevate.com' })

      expect(res.status).toBe(404)
    })

    it('returns 401 when onboarding user is not authenticated', async () => {
      enableOnboardingV2FeatureFlag()

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .post('/product-setup/admin-user')
        .set('x-request-id', 'test-req-id')
        .send({ admin_email: 'setup-admin@ailevate.com' })

      expect(res.status).toBe(401)
    })

    it('creates admin user from AKV email when onboarding session is authenticated', async () => {
      enableOnboardingV2FeatureFlag()
      testEnvironment.setAppConfig({ nodeEnv: 'local' })

      testEnvironment.spies.productSetupController
        .spyFor('verifySetupMagicLink')
        .mockImplementation(async (req: any) => {
          await new Promise<void>((resolve, reject) => {
            req.login(
              { email: 'setup-admin@ailevate.com' },
              (loginErr: any) => {
                if (loginErr) {
                  reject(loginErr)
                  return
                }

                req.session.save((saveErr: any) => {
                  if (saveErr) {
                    reject(saveErr)
                    return
                  }

                  resolve()
                })
              }
            )
          })

          return testEnvironment.appConfig.clientWebappRedirectUrl
        })

      testEnvironment.spies.productSetupController
        .spyFor('saveSetupAdminUser')
        .mockResolvedValue({ ok: true })

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const agent = request.agent(app)

      await agent
        .get('/product-setup/verify-magic-link')
        .set('x-request-id', 'test-req-id')
        .query({ token: 'token-123' })

      const res = await agent
        .post('/product-setup/admin-user')
        .set('x-request-id', 'test-req-id')
        .send({ admin_email: 'setup-admin@ailevate.com' })

      expect(res.status).toBe(200)
      expect(res.body).toEqual({ ok: true })
      expect(
        testEnvironment.spies.productSetupController.spyFor(
          'saveSetupAdminUser'
        )
      ).toHaveBeenCalledWith(
        { admin_email: 'setup-admin@ailevate.com' },
        'test-req-id'
      )
    })

    it('returns 400 when provided email does not match AKV email', async () => {
      enableOnboardingV2FeatureFlag()
      testEnvironment.setAppConfig({ nodeEnv: 'local' })

      testEnvironment.spies.productSetupController
        .spyFor('verifySetupMagicLink')
        .mockImplementation(async (req: any) => {
          await new Promise<void>((resolve, reject) => {
            req.login(
              { email: 'setup-admin@ailevate.com' },
              (loginErr: any) => {
                if (loginErr) {
                  reject(loginErr)
                  return
                }

                req.session.save((saveErr: any) => {
                  if (saveErr) {
                    reject(saveErr)
                    return
                  }

                  resolve()
                })
              }
            )
          })

          return testEnvironment.appConfig.clientWebappRedirectUrl
        })

      testEnvironment.spies.productSetupController
        .spyFor('saveSetupAdminUser')
        .mockRejectedValue(
          new ValidationError(
            'Provided admin email does not match the configured admin email'
          )
        )

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const agent = request.agent(app)

      await agent
        .get('/product-setup/verify-magic-link')
        .set('x-request-id', 'test-req-id')
        .query({ token: 'token-123' })

      const res = await agent
        .post('/product-setup/admin-user')
        .set('x-request-id', 'test-req-id')
        .send({ admin_email: 'other-admin@ailevate.com' })

      expect(res.status).toBe(400)
    })
  })

  describe('GET /product-setup/verify-magic-link', () => {
    it('returns 404 when onboarding feature flag is disabled', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .get('/product-setup/verify-magic-link')
        .query({ token: 'token-123' })

      expect(res.status).toBe(404)
    })

    it('validates setup magic link login and redirects when onboarding feature flag is enabled', async () => {
      const redirectUrl = `${testEnvironment.appConfig.clientWebappRedirectUrl}?from=setup`

      enableOnboardingV2FeatureFlag()

      testEnvironment.spies.productSetupController
        .spyFor('verifySetupMagicLink')
        .mockResolvedValue(redirectUrl)

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .get('/product-setup/verify-magic-link')
        .set('x-request-id', 'test-req-id')
        .query({ token: 'token-123' })

      expect(res.status).toBe(302)
      expect(res.headers.location).toBe(redirectUrl)
      expect(
        testEnvironment.spies.productSetupController.spyFor(
          'verifySetupMagicLink'
        )
      ).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ token: 'token-123' }),
        'test-req-id'
      )
    })
  })
})
