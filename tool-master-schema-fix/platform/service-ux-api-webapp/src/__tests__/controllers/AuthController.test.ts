import express, { type Request } from 'express'
import type { LogInOptions } from 'passport'
import request from 'supertest'
import { ValidationError } from '@/library-common-resources/errors/exceptions'
import { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('AuthController', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const controller = testEnvironment.authController

  const requestId = 'test-request-id'

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  const invokeWithRequest = async <T>(
    invoke: (req: Request) => Promise<T> | T,
    options?: {
      configureRequest?: (req: Request) => void
      body?: string | object
    }
  ): Promise<T> => {
    const app = express()
    app.use(express.json())

    let resolveResult: (value: T) => void = () => {}
    let rejectResult: (reason?: unknown) => void = () => {}

    const resultPromise = new Promise<T>((resolve, reject) => {
      resolveResult = resolve
      rejectResult = reject
    })

    app.post('/invoke', async (req, res) => {
      try {
        options?.configureRequest?.(req)
        const result = await invoke(req)
        resolveResult(result)
      } catch (error) {
        rejectResult(error)
      }

      res.status(204).send()
    })

    const requestBuilder = request(app).post('/invoke')

    if (options?.body !== undefined) {
      requestBuilder.send(options.body)
    }

    await requestBuilder

    return await resultPromise
  }

  const captureRequest = async (): Promise<Request> => {
    const app = express()

    let resolveRequest: (value: Request) => void = () => {}

    const requestPromise = new Promise<Request>(resolve => {
      resolveRequest = resolve
    })

    app.get('/capture', (req, res) => {
      resolveRequest(req)
      res.status(204).send()
    })

    await request(app).get('/capture')

    return await requestPromise
  }

  describe('getOpenIdRedirectIfAuthenticated', () => {
    it('returns redirect url when request is authenticated', async () => {
      const result = await invokeWithRequest(
        req => controller.getOpenIdRedirectIfAuthenticated(req),
        {
          configureRequest: req => {
            req.isAuthenticated = (): this is Express.AuthenticatedRequest =>
              true
          }
        }
      )

      expect(result).toBe(testEnvironment.appConfig.clientWebappRedirectUrl)
    })

    it('returns null when request is not authenticated', async () => {
      const result = await invokeWithRequest(
        req => controller.getOpenIdRedirectIfAuthenticated(req),
        {
          configureRequest: req => {
            req.isAuthenticated = (): this is Express.AuthenticatedRequest =>
              false
          }
        }
      )

      expect(result).toBeNull()
    })
  })

  describe('requestMagicLink', () => {
    it('uses magicLinkService to send magic link', async () => {
      const body = TestUtils.createFixture(
        LoginDomain.validators.MagicLinkEmailCreateRequestSchema
      )
      const response = TestUtils.createFixture(
        LoginDomain.validators.MagicLinkEmailCreateResponseSchema
      )

      testEnvironment.spies.magicLinkService
        .spyFor('sendMagicLink')
        .mockResolvedValue(response)

      const result = await invokeWithRequest(req =>
        controller.requestMagicLink(req, body, requestId)
      )

      expect(result).toEqual(response)
      expect(
        testEnvironment.spies.magicLinkService.spyFor('sendMagicLink')
      ).toHaveBeenCalledWith(body.email, requestId, expect.any(String))
    })

    it('normalizes IPv4-mapped IPv6 request IP before calling magicLinkService', async () => {
      const body = TestUtils.createFixture(
        LoginDomain.validators.MagicLinkEmailCreateRequestSchema
      )
      const response = TestUtils.createFixture(
        LoginDomain.validators.MagicLinkEmailCreateResponseSchema
      )

      testEnvironment.spies.magicLinkService
        .spyFor('sendMagicLink')
        .mockResolvedValue(response)

      await invokeWithRequest(
        req => controller.requestMagicLink(req, body, requestId),
        {
          configureRequest: req => {
            Object.defineProperty(req, 'ip', {
              configurable: true,
              value: '::ffff:127.0.0.1'
            })
          }
        }
      )

      expect(
        testEnvironment.spies.magicLinkService.spyFor('sendMagicLink')
      ).toHaveBeenCalledWith(body.email, requestId, '127.0.0.1')
    })

    it('throws ValidationError for invalid email format', async () => {
      const invalidBody = {
        email: 'invalid-email'
      } satisfies LoginDomain.MagicLinkEmailCreateRequest
      const req = await captureRequest()

      await expect(
        controller.requestMagicLink(req, invalidBody, requestId)
      ).rejects.toBeInstanceOf(ValidationError)
    })
  })

  describe('verifyMagicLink', () => {
    it('returns missing token/code error redirect when both are absent', async () => {
      const query = {} satisfies LoginDomain.MagicLinkEmailVerifyQuery

      const result = await invokeWithRequest(req =>
        controller.verifyMagicLink(req, query, requestId)
      )

      expect(result).toContain('error=email_missing_token_code')
    })

    it('returns invalid code redirect when code verification fails', async () => {
      const query = {
        code: '123456'
      } satisfies LoginDomain.MagicLinkEmailVerifyQuery

      testEnvironment.spies.magicLinkService
        .spyFor('verifyCode')
        .mockReturnValue(null)

      const result = await invokeWithRequest(req =>
        controller.verifyMagicLink(req, query, requestId)
      )

      expect(result).toContain('error=email_invalid_code')
      expect(
        testEnvironment.spies.magicLinkService.spyFor('verifyCode')
      ).toHaveBeenCalledWith('123456')
    })

    it('returns generic error redirect when token login has no session', async () => {
      const email = 'token.user@example.com'
      const query = {
        token: 'valid-token'
      } satisfies LoginDomain.MagicLinkEmailVerifyQuery

      testEnvironment.spies.magicLinkService
        .spyFor('verifyToken')
        .mockReturnValue({ email })
      testEnvironment.spies.magicLinkService
        .spyFor('createUserFromEmail')
        .mockResolvedValue({ status: 'success', email })

      const result = await invokeWithRequest(
        req => controller.verifyMagicLink(req, query, requestId),
        {
          configureRequest: req => {
            function loginStub(
              _user: Express.User,
              done: (err: unknown) => void
            ): void
            function loginStub(
              _user: Express.User,
              _options: LogInOptions,
              done: (err: unknown) => void
            ): void
            function loginStub(
              _user: Express.User,
              optionsOrDone: LogInOptions | ((err: unknown) => void),
              done?: (err: unknown) => void
            ): void {
              if (typeof optionsOrDone === 'function') {
                optionsOrDone(undefined)
                return
              }

              done?.(undefined)
            }

            req.login = loginStub
          }
        }
      )

      expect(result).toContain('error=email_generic_error')
    })
  })
})
