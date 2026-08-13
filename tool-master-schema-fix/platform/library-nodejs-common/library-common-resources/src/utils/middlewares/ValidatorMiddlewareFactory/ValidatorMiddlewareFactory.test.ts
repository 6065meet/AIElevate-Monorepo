import type { NextFunction, Request, Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { NotFoundError } from '../../../errors/exceptions'
import { LoginDomain } from '../../../validators/domains/Login'
import { ValidatorMiddlewareFactory } from '../ValidatorMiddlewareFactory'

const _mockOpenApiRegistry = {
  registerPath: vi.fn()
} as unknown

const mockLogger = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn()
}

// Express-like mock objects
const createMockRequest = (overrides: Partial<Request> = {}): Request => {
  const baseRequest = {
    query: {},
    params: {},
    body: {},
    method: 'GET',
    path: '/test',
    route: { path: '/test' },
    // Add other essential Express Request properties
    headers: {},
    url: '/test',
    originalUrl: '/test',
    baseUrl: '',
    hostname: 'localhost',
    protocol: 'http',
    secure: false,
    ip: '127.0.0.1',
    ips: [],
    subdomains: [],
    cookies: {},
    signedCookies: {},
    ...overrides
  }

  // Ensure method is explicitly set and not overridden to undefined
  if (!baseRequest.method) {
    baseRequest.method = 'GET'
  }

  return baseRequest as Request
}

const createMockResponse = (): Response => {
  const headers: Record<string, number | string | string[]> = {}

  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
    setHeader: vi.fn((key: string, value: number | string | string[]) => {
      headers[key] = value
    }),
    getHeader: vi.fn((key: string) => headers[key])
  } as unknown as Response

  return res
}

const mockNext: NextFunction = vi.fn()

describe('ValidatorMiddlewareFactory', () => {
  let factory: ValidatorMiddlewareFactory
  let withValidators: ReturnType<ValidatorMiddlewareFactory['create']>

  beforeEach(() => {
    vi.clearAllMocks()

    factory = new ValidatorMiddlewareFactory({
      context: {
        getLogger: () => mockLogger
      }
    })

    withValidators = factory.create()
  })

  describe('successful validation and response', () => {
    it('should validate request data and send typed response', async () => {
      const req = createMockRequest({
        method: 'POST',
        path: '/users',
        query: { page: '1', limit: '10' },
        params: { id: '123' },
        body: { name: 'John Doe', email: 'john@example.com' }
      })
      const res = createMockResponse()

      const userSchema = z.object({
        name: z.string(),
        email: z.email()
      })

      const responseSchema = z.object({
        id: z.string(),
        name: z.string(),
        createdAt: z.date()
      })

      const middleware = withValidators({
        method: 'post',
        path: '/users',
        query: {
          schema: z.object({
            page: z.coerce.number(),
            limit: z.coerce.number()
          }),
          description: 'Pagination parameters'
        },
        params: {
          schema: z.object({ id: z.string() }),
          description: 'User ID'
        },
        body: {
          schema: userSchema,
          description: 'User data'
        },
        response: {
          schema: responseSchema,
          description: 'Created user'
        },
        loggerMessages: {
          onSuccess: 'User created successfully',
          onError: 'User creation failed'
        }
      })(async ({ query, params, body, send }) => {
        // Verify all data is properly typed and validated
        expect(query.page).toBe(1)
        expect(query.limit).toBe(10)
        expect(params.id).toBe('123')
        expect(body.name).toBe('John Doe')
        expect(body.email).toBe('john@example.com')

        return send({
          id: 'user-456',
          name: body.name,
          createdAt: new Date('2023-01-01')
        })
      })

      await middleware(req, res, mockNext)

      // Assert that res.json was called with the correct data
      expect(res.json).toHaveBeenCalledWith({
        id: 'user-456',
        name: 'John Doe',
        createdAt: new Date('2023-01-01')
      })

      // Assert OpenAPI registration was called with standard error responses
      // expect(mockOpenApiRegistry.registerPath).toHaveBeenCalledWith(
      //   expect.objectContaining({
      //     method: 'post',
      //     path: '/users',
      //     request: expect.objectContaining({
      //       query: expect.any(Object),
      //       params: expect.any(Object),
      //       body: expect.objectContaining({
      //         description: 'User data'
      //       })
      //     }),
      //     responses: expect.objectContaining({
      //       '200': expect.objectContaining({
      //         description: 'Created user'
      //       }),
      //       '400': expect.objectContaining({
      //         description: 'Validation error'
      //       }),
      //       '401': expect.objectContaining({
      //         description: 'Unauthenticated'
      //       }),
      //       '404': expect.objectContaining({
      //         description: 'Resource not found'
      //       }),
      //       '500': expect.objectContaining({
      //         description: 'Internal server error'
      //       }),
      //       '501': expect.objectContaining({
      //         description: 'Not implemented'
      //       }),
      //       '502': expect.objectContaining({
      //         description: 'Bad gateway'
      //       })
      //     })
      //   })
      // )
    })
  })

  describe('validation errors', () => {
    it('should return 400 error for invalid request data', async () => {
      const req = createMockRequest({
        method: 'POST',
        path: '/users',
        body: { name: '', email: 'invalid-email' } // Invalid data
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'post',
        path: '/users',
        body: {
          schema: z.object({
            name: z.string().min(1),
            email: z.email()
          }),
          description: 'User data'
        },
        response: {
          schema: z.object({ id: z.string() }),
          description: 'Success'
        },
        loggerMessages: {
          onSuccess: 'User created successfully',
          onError: 'User creation failed'
        }
      })(async ({ send }) => {
        return send({ id: 'should-not-reach' })
      })

      await middleware(req, res, mockNext)

      // Should log validation error with the new consistent structure
      expect(mockLogger.error).toHaveBeenCalledWith({
        message: 'Request body validation failed',
        metadata: {
          route: '/users',
          method: 'POST',
          duration: expect.stringMatching(/\d+\.\d+ms/),
          exceptionMessage: 'Request body validation failed',
          zodErrors: expect.stringContaining('Too small')
        },
        requestId: undefined,
        userId: undefined
      })

      // Should return validation error with meta containing zodErrors
      expect(res.status).toHaveBeenCalledWith(400)
      expect(res.json).toHaveBeenCalledWith({
        type: 'ValidationError',
        error: 'Request body validation failed',
        meta: {
          zodErrors: expect.stringContaining('Too small')
        }
      })
    })

    it('should return 500 error for response validation failure', async () => {
      const req = createMockRequest({
        method: 'GET',
        path: '/users/123'
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'get',
        path: '/users/123',
        response: {
          schema: z.object({
            id: z.string(),
            email: z.email() // Strict email validation
          }),
          description: 'User data'
        },
        loggerMessages: {
          onSuccess: 'User created successfully',
          onError: 'User creation failed'
        }
      })(async ({ send }) => {
        // Return invalid response data
        return send({
          id: '123',
          email: 'invalid-email' // This will fail validation
        })
      })

      await middleware(req, res, mockNext)

      // Should set 500 status and return error using predefined helper
      expect(res.status).toHaveBeenCalledWith(500)
      expect(res.json).toHaveBeenCalledWith({
        type: 'ValidationError',
        error: 'Response payload validation failed',
        meta: {
          zodErrors: expect.stringContaining('Invalid email')
        }
      })

      // Should log response validation error with new consistent structure
      expect(mockLogger.error).toHaveBeenCalledWith({
        message: 'Response payload validation failed',
        metadata: {
          route: '/users/123',
          method: 'GET',
          duration: expect.stringMatching(/\d+\.\d+ms/),
          exceptionMessage: 'Response payload validation failed',
          zodErrors: expect.stringContaining('Invalid email')
        },
        requestId: undefined,
        userId: undefined
      })
    })
  })

  describe('predefined error handlers', () => {
    it('should provide sendValidationError helper', async () => {
      const req = createMockRequest({
        method: 'POST',
        path: '/test-validation'
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'post',
        path: '/test-validation',
        response: {
          schema: z.object({ success: z.boolean() }),
          description: 'Success response'
        },
        loggerMessages: {
          onSuccess: 'Test done successfully',
          onError: 'Test failed'
        }
      })(async ({ sendValidationError }) => {
        return sendValidationError({ error: 'Custom validation failed' })
      })

      await middleware(req, res, mockNext)

      expect(res.status).toHaveBeenCalledWith(400)
      expect(res.json).toHaveBeenCalledWith({
        type: 'ValidationError',
        error: 'Custom validation failed'
      })
    })

    it('should provide sendAuthenticationError helper', async () => {
      const req = createMockRequest({
        method: 'POST',
        path: '/test-authentication'
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'post',
        path: '/test-authentication',
        response: {
          schema: z.object({ success: z.boolean() }),
          description: 'Success response'
        },
        loggerMessages: {
          onSuccess: 'Test done successfully',
          onError: 'Test failed'
        }
      })(async ({ sendAuthenticationError }) => {
        return sendAuthenticationError({ error: 'Invalid credentials' })
      })

      await middleware(req, res, mockNext)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(res.json).toHaveBeenCalledWith({
        type: 'Unauthenticated',
        error: 'Invalid credentials'
      })
    })

    it('should provide sendNotImplementedError helper', async () => {
      const req = createMockRequest({
        method: 'POST',
        path: '/test-not-implemented'
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'post',
        path: '/test-not-implemented',
        response: {
          schema: z.object({ success: z.boolean() }),
          description: 'Success response'
        },
        loggerMessages: {
          onSuccess: 'Test done successfully',
          onError: 'Test failed'
        }
      })(async ({ sendNotImplementedError }) => {
        return sendNotImplementedError({ error: 'Feature coming soon' })
      })

      await middleware(req, res, mockNext)

      expect(res.status).toHaveBeenCalledWith(501)
      expect(res.json).toHaveBeenCalledWith({
        type: 'NotImplemented',
        error: 'Feature coming soon'
      })
    })

    it('should provide sendNotFoundError helper', async () => {
      const req = createMockRequest({
        method: 'GET',
        path: '/test-not-found'
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'get',
        path: '/test-not-found',
        response: {
          schema: z.object({ success: z.boolean() }),
          description: 'Success response'
        },
        loggerMessages: {
          onSuccess: 'Test done successfully',
          onError: 'Test failed'
        }
      })(async ({ sendNotFoundError }) => {
        return sendNotFoundError({ error: 'Resource not found' })
      })

      await middleware(req, res, mockNext)

      expect(res.status).toHaveBeenCalledWith(404)
      expect(res.json).toHaveBeenCalledWith({
        type: 'NotFound',
        error: 'Resource not found'
      })
    })

    it('should provide sendInternalServerError helper', async () => {
      const req = createMockRequest({
        method: 'POST',
        path: '/test-internal-error'
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'post',
        path: '/test-internal-error',
        response: {
          schema: z.object({ success: z.boolean() }),
          description: 'Success response'
        },
        loggerMessages: {
          onSuccess: 'Test done successfully',
          onError: 'Test failed'
        }
      })(async ({ sendInternalServerError }) => {
        return sendInternalServerError({
          error: 'Database connection failed'
        })
      })

      await middleware(req, res, mockNext)

      expect(res.status).toHaveBeenCalledWith(500)
      expect(res.json).toHaveBeenCalledWith({
        type: 'InternalServerError',
        error: 'Database connection failed'
      })
    })

    it('should provide sendBadGatewayError helper', async () => {
      const req = createMockRequest({
        method: 'POST',
        path: '/test-bad-gateway'
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'post',
        path: '/test-bad-gateway',
        response: {
          schema: z.object({ success: z.boolean() }),
          description: 'Success response'
        },
        loggerMessages: {
          onSuccess: 'Test done successfully',
          onError: 'Test failed'
        }
      })(async ({ sendBadGatewayError }) => {
        return sendBadGatewayError({ error: 'Upstream service error' })
      })

      await middleware(req, res, mockNext)

      expect(res.status).toHaveBeenCalledWith(502)
      expect(res.json).toHaveBeenCalledWith({
        type: 'BadGateway',
        error: 'Upstream service error'
      })
    })
  })

  describe('response utilities', () => {
    it('should set response headers using setResHeader helper', async () => {
      const req = createMockRequest({
        method: 'GET',
        path: '/test-response-headers'
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'get',
        path: '/test-response-headers',
        response: {
          schema: z.object({ ok: z.boolean() }),
          description: 'Header test response'
        },
        loggerMessages: {
          onSuccess: 'Headers set successfully',
          onError: 'Failed to set headers'
        }
      })(async ({ setResHeader, send }) => {
        setResHeader('x-custom-header', 'custom-value')
        return send({ ok: true })
      })

      await middleware(req, res, mockNext)

      expect(res.setHeader).toHaveBeenCalledWith(
        'x-custom-header',
        'custom-value'
      )
      expect(res.getHeader('x-custom-header')).toBe('custom-value')
    })

    it('should support numeric header values with setResHeader helper', async () => {
      const req = createMockRequest({
        method: 'POST',
        path: '/test-numeric-header'
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'post',
        path: '/test-numeric-header',
        response: {
          schema: z.object({ status: z.literal('ok') }),
          description: 'Numeric header test'
        },
        loggerMessages: {
          onSuccess: 'Numeric header set successfully',
          onError: 'Failed to set numeric header'
        }
      })(async ({ setResHeader, send }) => {
        setResHeader('content-length', 123)
        return send({ status: 'ok' })
      })

      await middleware(req, res, mockNext)

      expect(res.setHeader).toHaveBeenCalledWith('content-length', 123)
      expect(res.getHeader('content-length')).toBe(123)
    })
  })

  describe('type inference', () => {
    it('should properly infer types from schemas', async () => {
      const req = createMockRequest({
        query: { page: '1' },
        params: { userId: '123e4567-e89b-12d3-a456-426614174000' }, // Valid UUID
        body: { name: 'John', age: 30 }
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'post',
        path: '/process-user',
        query: {
          schema: z.object({ page: z.coerce.number() }),
          description: 'Query params'
        },
        params: {
          schema: z.object({ userId: z.string().uuid() }),
          description: 'Path params'
        },
        body: {
          schema: z.object({
            name: z.string(),
            age: z.number()
          }),
          description: 'Request body'
        },
        response: {
          schema: z.object({
            success: z.boolean(),
            data: z.object({
              id: z.string(),
              processedAt: z.date()
            })
          }),
          description: 'Success response'
        },
        loggerMessages: {
          onSuccess: 'Test done successfully',
          onError: 'Test failed'
        }
      })(async ({ query, params, body, send }) => {
        // TypeScript should infer these types correctly
        const pageNumber: number = query.page
        const userId: string = params.userId
        const userName: string = body.name
        const userAge: number = body.age

        // Verify the values are correctly parsed/validated
        expect(typeof pageNumber).toBe('number')
        expect(typeof userId).toBe('string')
        expect(typeof userName).toBe('string')
        expect(typeof userAge).toBe('number')

        return send({
          success: true,
          data: {
            id: 'processed-123',
            processedAt: new Date()
          }
        })
      })

      // This should not throw any TypeScript errors
      await middleware(req, res, mockNext)

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            id: 'processed-123',
            processedAt: expect.any(Date)
          })
        })
      )
    })
  })

  describe('edge cases', () => {
    it('should handle missing optional schemas', async () => {
      const req = createMockRequest({
        method: 'GET',
        path: '/health'
      })
      const res = createMockResponse()

      // Minimal configuration with no validation schemas
      const middleware = withValidators({
        method: 'get',
        path: '/health',
        response: {
          schema: z.object({ status: z.string() }),
          description: 'Health check'
        },
        loggerMessages: {
          onSuccess: 'Heathcheck done successfully',
          onError: 'Heathcheck failed'
        }
      })(async ({ query, params, body, send }) => {
        // These should be 'unknown' types but not cause runtime errors
        expect(query).toBeDefined()
        expect(params).toBeDefined()
        expect(body).toBeDefined()

        return send({ status: 'ok' })
      })

      await middleware(req, res, mockNext)

      expect(res.json).toHaveBeenCalledWith({ status: 'ok' })
    })

    it('should handle invalid HTTP methods gracefully', async () => {
      // Test that the _ensureMethodIsValid method properly validates HTTP methods
      const req = createMockRequest({
        method: 'GET',
        path: '/test'
      })
      const res = createMockResponse()

      // This should not throw during middleware creation since 'get' is valid
      const middleware = withValidators({
        method: 'get',
        path: '/test',
        response: {
          schema: z.object({ message: z.string() }),
          description: 'Success'
        },
        loggerMessages: {
          onSuccess: 'Test done successfully',
          onError: 'Test failed'
        }
      })(async ({ send }) => {
        return send({ message: 'test' })
      })

      await middleware(req, res, mockNext)
      expect(res.json).toHaveBeenCalledWith({ message: 'test' })
    })
  })

  describe('real domain validators', () => {
    it('should work with LoginDomain validators', async () => {
      const req = createMockRequest({
        method: 'GET',
        path: '/login-methods',
        params: {}
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'get',
        path: '/login-methods',
        params: {
          description: 'Path parameters',
          schema: LoginDomain.validators.LoginMethodsGetRequestSchema
        },
        response: {
          description: 'Successful response',
          schema: LoginDomain.validators.LoginMethodsGetResponseSchema
        },
        loggerMessages: {
          onSuccess: 'Login methods fetched successfully',
          onError: 'Failed to fetch login methods'
        }
      })(async ({ params, send }) => {
        // params is now properly typed based on LoginMethodsGetRequestSchema
        console.log('Login methods request params:', params)

        // Use send for type-safe responses
        return send({
          login_methods: [
            {
              id: 'email' as const,
              name: 'Email Login',
              active: true
            }
          ]
        })
      })

      await middleware(req, res, mockNext)

      expect(res.json).toHaveBeenCalledWith({
        login_methods: [
          {
            id: 'email',
            name: 'Email Login',
            active: true
          }
        ]
      })
    })
  })

  describe('exception handling', () => {
    it('should catch and handle async exceptions thrown in handler', async () => {
      const req = createMockRequest({
        method: 'POST',
        path: '/test-async-error'
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'post',
        path: '/test-async-error',
        response: {
          schema: z.object({ success: z.boolean() }),
          description: 'Success response'
        },
        loggerMessages: {
          onSuccess: 'Operation completed successfully',
          onError: 'Operation failed with error'
        }
      })(async () => {
        // Simulate some async work before throwing
        await new Promise(resolve => setTimeout(resolve, 1))
        throw new Error('Async operation failed')
      })

      await middleware(req, res, mockNext)

      // Should log the error with proper metadata including new fields
      expect(mockLogger.error).toHaveBeenCalledWith({
        message: 'Operation failed with error',
        metadata: {
          route: '/test-async-error',
          method: 'POST',
          duration: expect.stringMatching(/\d+\.\d+ms/),
          exceptionMessage: 'Async operation failed',
          stack: expect.any(String)
        },
        requestId: undefined,
        userId: undefined
      })

      // Should return 500 error response
      expect(res.status).toHaveBeenCalledWith(500)
      expect(res.json).toHaveBeenCalledWith({
        type: 'InternalServerError',
        error: 'Async operation failed',
        meta: {
          stack: expect.arrayContaining([
            expect.objectContaining({
              file: expect.stringContaining(
                'ValidatorMiddlewareFactory.test.ts'
              ),
              line: expect.any(Number),
              raw: expect.any(String)
            })
          ])
        }
      })

      // Should NOT log success message
      expect(mockLogger.info).not.toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Operation completed successfully'
        })
      )
    })

    it('should catch and handle sync exceptions thrown in handler', async () => {
      const req = createMockRequest({
        method: 'GET',
        path: '/test-sync-error'
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'get',
        path: '/test-sync-error',
        response: {
          schema: z.object({ data: z.string() }),
          description: 'Success response'
        },
        loggerMessages: {
          onSuccess: 'Data retrieved successfully',
          onError: 'Failed to retrieve data'
        }
      })(async () => {
        // Throw synchronous error immediately
        throw new Error('Sync operation failed')
      })

      await middleware(req, res, mockNext)

      // Should log the error with proper metadata including new fields
      expect(mockLogger.error).toHaveBeenCalledWith({
        message: 'Failed to retrieve data',
        metadata: {
          route: '/test-sync-error',
          method: 'GET',
          duration: expect.stringMatching(/\d+\.\d+ms/),
          exceptionMessage: 'Sync operation failed',
          stack: expect.any(String)
        },
        requestId: undefined,
        userId: undefined
      })

      // Should return 500 error response
      expect(res.status).toHaveBeenCalledWith(500)
      expect(res.json).toHaveBeenCalledWith({
        type: 'InternalServerError',
        error: 'Sync operation failed',
        meta: {
          stack: expect.arrayContaining([
            expect.objectContaining({
              file: expect.any(String),
              line: expect.any(Number),
              raw: expect.any(String)
            })
          ])
        }
      })

      // Should NOT log success message
      expect(mockLogger.info).not.toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Data retrieved successfully'
        })
      )
    })

    it('should hide response stack traces in production while logging the stack', async () => {
      const productionFactory = new ValidatorMiddlewareFactory({
        context: {
          getLogger: () => mockLogger,
          isProduction: true
        }
      })
      const productionWithValidators = productionFactory.create()
      const req = createMockRequest({
        method: 'GET',
        path: '/test-production-error'
      })
      const res = createMockResponse()

      const middleware = productionWithValidators({
        method: 'get',
        path: '/test-production-error',
        response: {
          schema: z.object({ data: z.string() }),
          description: 'Success response'
        },
        loggerMessages: {
          onSuccess: 'Data retrieved successfully',
          onError: 'Failed to retrieve data'
        }
      })(async () => {
        throw new Error('Production operation failed')
      })

      await middleware(req, res, mockNext)

      expect(mockLogger.error).toHaveBeenCalledWith({
        message: 'Failed to retrieve data',
        metadata: {
          route: '/test-production-error',
          method: 'GET',
          duration: expect.stringMatching(/\d+\.\d+ms/),
          exceptionMessage: 'Production operation failed',
          stack: expect.any(String)
        },
        requestId: undefined,
        userId: undefined
      })

      expect(res.status).toHaveBeenCalledWith(500)
      expect(res.json).toHaveBeenCalledWith({
        type: 'InternalServerError',
        error: 'Production operation failed'
      })
    })

    it('should handle exceptions thrown during async operations within handler', async () => {
      const req = createMockRequest({
        method: 'POST',
        path: '/test-database-error',
        body: { userId: '123' }
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'post',
        path: '/test-database-error',
        body: {
          schema: z.object({ userId: z.string() }),
          description: 'User ID'
        },
        response: {
          schema: z.object({
            user: z.object({ id: z.string(), name: z.string() })
          }),
          description: 'User data'
        },
        loggerMessages: {
          onSuccess: 'User data fetched successfully',
          onError: 'Database operation failed'
        }
      })(async ({ body, send }) => {
        // Simulate database operation that fails
        const fetchUser = async (id: string) => {
          await new Promise(resolve => setTimeout(resolve, 5)) // Simulate DB delay
          throw new Error(`Database connection timeout for user ${id}`)
        }

        const user = await fetchUser(body.userId) // This will throw
        return send({ user })
      })

      await middleware(req, res, mockNext)

      // Should log the error with the custom message and new structure
      expect(mockLogger.error).toHaveBeenCalledWith({
        message: 'Database operation failed',
        metadata: {
          route: '/test-database-error',
          method: 'POST',
          duration: expect.stringMatching(/\d+\.\d+ms/),
          exceptionMessage: 'Database connection timeout for user 123',
          stack: expect.any(String)
        },
        requestId: undefined,
        userId: undefined
      })

      // Should return 500 with the custom error message
      expect(res.status).toHaveBeenCalledWith(500)
      expect(res.json).toHaveBeenCalledWith({
        type: 'InternalServerError',
        error: 'Database connection timeout for user 123',
        meta: {
          stack: expect.arrayContaining([
            expect.objectContaining({
              file: expect.any(String),
              line: expect.any(Number),
              raw: expect.any(String)
            })
          ])
        }
      })
    })

    it('should handle NotFoundError exceptions thrown in handler', async () => {
      const req = createMockRequest({
        method: 'GET',
        path: '/users/nonexistent'
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'get',
        path: '/users/nonexistent',
        response: {
          schema: z.object({
            user: z.object({ id: z.string(), name: z.string() })
          }),
          description: 'User data'
        },
        loggerMessages: {
          onSuccess: 'User found successfully',
          onError: 'User lookup failed'
        }
      })(async () => {
        // Throw a NotFoundError to test exception handling
        throw new NotFoundError('User with ID nonexistent does not exist')
      })

      await middleware(req, res, mockNext)

      // Should return 404 error response automatically
      expect(res.status).toHaveBeenCalledWith(404)
      expect(res.json).toHaveBeenCalledWith({
        type: 'NotFound',
        error: 'User with ID nonexistent does not exist'
      })

      // Should log the error with proper metadata
      expect(mockLogger.error).toHaveBeenCalledWith({
        message: 'User with ID nonexistent does not exist',
        metadata: {
          route: '/users/nonexistent',
          method: 'GET',
          duration: expect.stringMatching(/\d+\.\d+ms/),
          exceptionMessage: 'User with ID nonexistent does not exist',
          zodErrors: undefined
        },
        requestId: undefined,
        userId: undefined
      })
    })

    it('should handle promise rejections properly', async () => {
      const req = createMockRequest({
        method: 'GET',
        path: '/test-promise-rejection'
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'get',
        path: '/test-promise-rejection',
        response: {
          schema: z.object({ result: z.string() }),
          description: 'Success response'
        },
        loggerMessages: {
          onSuccess: 'Promise resolved successfully',
          onError: 'Promise was rejected'
        }
      })(async ({ send }) => {
        // Create a rejected promise
        const rejectedPromise = Promise.reject(
          new Error('Promise rejection error')
        )
        await rejectedPromise // This will throw
        return send({ result: 'success' })
      })

      await middleware(req, res, mockNext)

      // Should catch the promise rejection as an exception
      expect(mockLogger.error).toHaveBeenCalledWith({
        message: 'Promise was rejected',
        metadata: {
          route: '/test-promise-rejection',
          method: 'GET',
          duration: expect.stringMatching(/\d+\.\d+ms/),
          exceptionMessage: 'Promise rejection error',
          stack: expect.any(String)
        },
        requestId: undefined,
        userId: undefined
      })

      expect(res.status).toHaveBeenCalledWith(500)
      expect(res.json).toHaveBeenCalledWith({
        type: 'InternalServerError',
        error: 'Promise rejection error',
        meta: {
          stack: expect.arrayContaining([
            expect.objectContaining({
              file: expect.any(String),
              line: expect.any(Number),
              raw: expect.any(String)
            })
          ])
        }
      })
    })

    it('should handle exceptions that occur after successful validation', async () => {
      const req = createMockRequest({
        method: 'PUT',
        path: '/test-post-validation-error',
        params: { id: '123e4567-e89b-12d3-a456-426614174000' }, // Proper UUID format
        body: { name: 'Valid Name', email: 'valid@example.com' }
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'put',
        path: '/test-post-validation-error',
        params: {
          schema: z.object({ id: z.string().uuid() }),
          description: 'Valid UUID'
        },
        body: {
          schema: z.object({
            name: z.string().min(1),
            email: z.email()
          }),
          description: 'Valid user data'
        },
        response: {
          schema: z.object({ updated: z.boolean() }),
          description: 'Update result'
        },
        loggerMessages: {
          onSuccess: 'User updated successfully',
          onError: 'User update failed'
        }
      })(async ({ params, body }) => {
        // All validation passes, but business logic fails
        expect(params.id).toBe('123e4567-e89b-12d3-a456-426614174000')
        expect(body.name).toBe('Valid Name')
        expect(body.email).toBe('valid@example.com')

        // Simulate a business logic error after validation succeeds
        throw new Error('User is archived and cannot be updated')
      })

      await middleware(req, res, mockNext)

      // Should log the business logic error
      expect(mockLogger.error).toHaveBeenCalledWith({
        message: 'User update failed',
        metadata: {
          route: '/test-post-validation-error',
          method: 'PUT',
          duration: expect.stringMatching(/\d+\.\d+ms/),
          exceptionMessage: 'User is archived and cannot be updated',
          stack: expect.any(String)
        },
        requestId: undefined,
        userId: undefined
      })

      expect(res.status).toHaveBeenCalledWith(500)
      expect(res.json).toHaveBeenCalledWith({
        type: 'InternalServerError',
        error: 'User is archived and cannot be updated',
        meta: {
          stack: expect.arrayContaining([
            expect.objectContaining({
              file: expect.any(String),
              line: expect.any(Number),
              raw: expect.any(String)
            })
          ])
        }
      })
    })

    it('should call user-provided onError handler when exceptions occur', async () => {
      const req = createMockRequest({
        method: 'POST',
        path: '/test-user-error-handler'
      })
      const res = createMockResponse()
      let userErrorHandlerCalled = false
      let capturedError: unknown

      const middleware = withValidators({
        method: 'post',
        path: '/test-user-error-handler',
        response: {
          schema: z.object({ success: z.boolean() }),
          description: 'Success response'
        },
        loggerMessages: {
          onSuccess: 'Operation completed successfully',
          onError: 'Operation failed'
        }
      })(async ({ onError }) => {
        // Register the error handler
        onError(err => {
          userErrorHandlerCalled = true
          capturedError = err
        })

        // Throw an error to trigger the error handler
        throw new Error('Simulated error')
      })

      await middleware(req, res, mockNext)

      // Should have called the user error handler
      expect(userErrorHandlerCalled).toBe(true)
      // Should have received the original error
      expect(capturedError).toBeInstanceOf(Error)
      expect((capturedError as Error).message).toBe('Simulated error')

      // Should NOT log error since user handler succeeded
      expect(mockLogger.error).not.toHaveBeenCalled()

      // Should NOT return error response since user handler succeeded
      expect(res.status).not.toHaveBeenCalled()
      expect(res.json).not.toHaveBeenCalled()
    })

    it('should fallback to default error handling if user onError handler throws', async () => {
      const req = createMockRequest({
        method: 'POST',
        path: '/test-failing-error-handler'
      })
      const res = createMockResponse()

      const middleware = withValidators({
        method: 'post',
        path: '/test-failing-error-handler',
        response: {
          schema: z.object({ success: z.boolean() }),
          description: 'Success response'
        },
        loggerMessages: {
          onSuccess: 'Operation completed successfully',
          onError: 'Operation failed'
        }
      })(async ({ onError }) => {
        // Register an error handler that also throws
        onError(_err => {
          // Error handler receives the error and throws to test fallback behavior
          throw new Error('Error handler failed')
        })

        // Throw an error to trigger the error handler
        throw new Error('Original error')
      })

      await middleware(req, res, mockNext)

      // Should log both the original error and the error handler failure
      expect(mockLogger.error).toHaveBeenCalledWith({
        message: 'Operation failed',
        metadata: {
          route: '/test-failing-error-handler',
          method: 'POST',
          duration: expect.stringMatching(/\d+\.\d+ms/),
          exceptionMessage: 'Original error',
          stack: expect.any(String)
        },
        requestId: undefined,
        userId: undefined
      })

      expect(mockLogger.error).toHaveBeenCalledWith({
        message: 'User error handler failed',
        metadata: {
          route: '/test-failing-error-handler',
          method: 'POST',
          duration: expect.stringMatching(/\d+\.\d+ms/),
          exceptionMessage: 'Error handler failed',
          stack: expect.any(String)
        },
        requestId: undefined,
        userId: undefined
      })

      // Should still return error response
      expect(res.status).toHaveBeenCalledWith(500)
      expect(res.json).toHaveBeenCalledWith({
        type: 'InternalServerError',
        error: 'Original error',
        meta: {
          stack: expect.arrayContaining([
            expect.objectContaining({
              file: expect.any(String),
              line: expect.any(Number),
              raw: expect.any(String)
            })
          ])
        }
      })
    })

    it('should work with redirect in onError handler like in the example', async () => {
      const req = createMockRequest({
        method: 'POST',
        path: '/test-redirect-error-handler'
      })
      const res = createMockResponse()
      res.redirect = vi.fn() // Mock the redirect function

      const middleware = withValidators({
        method: 'post',
        path: '/test-redirect-error-handler',
        response: {
          schema: z.object({ success: z.boolean() }),
          description: 'Success response'
        },
        loggerMessages: {
          onSuccess: 'Authentication successful',
          onError: 'Authentication failed'
        }
      })(async ({ onError, redirect }) => {
        // Register error handler that redirects (like in the user's example)
        onError(err => {
          // User can now inspect the error and make decisions
          if (err instanceof Error && err.message.includes('Authentication')) {
            return redirect('http://example.com/auth-error')
          }
          return redirect('http://example.com/error')
        })

        // Simulate authentication failure
        throw new Error('Authentication failed')
      })

      await middleware(req, res, mockNext)

      // Should have called redirect in the error handler
      expect(res.redirect).toHaveBeenCalledWith('http://example.com/auth-error')

      // Should NOT log error since user handler succeeded
      expect(mockLogger.error).not.toHaveBeenCalled()

      // Should NOT call status/json since redirect was called and user handler succeeded
      expect(res.status).not.toHaveBeenCalled()
      expect(res.json).not.toHaveBeenCalled()
    })

    it('should allow users to inspect error details and make conditional decisions', async () => {
      const req = createMockRequest({
        method: 'POST',
        path: '/test-conditional-error-handler'
      })
      const res = createMockResponse()
      res.redirect = vi.fn()
      let handledErrorType: string | undefined

      const middleware = withValidators({
        method: 'post',
        path: '/test-conditional-error-handler',
        response: {
          schema: z.object({ success: z.boolean() }),
          description: 'Success response'
        },
        loggerMessages: {
          onSuccess: 'Operation successful',
          onError: 'Operation failed'
        }
      })(async ({ onError, redirect, sendValidationError }) => {
        // Register error handler that inspects the error
        onError(err => {
          if (err instanceof Error) {
            if (err.message.includes('validation')) {
              handledErrorType = 'validation'
              return sendValidationError({ error: 'Custom validation error' })
            } else if (err.message.toLowerCase().includes('auth')) {
              handledErrorType = 'auth'
              return redirect('/login')
            } else {
              handledErrorType = 'generic'
              return redirect('/error')
            }
          }
        })

        // Throw an auth-related error
        throw new Error('Authentication failed')
      })

      await middleware(req, res, mockNext)

      // Should have handled as auth error
      expect(handledErrorType).toBe('auth')
      expect(res.redirect).toHaveBeenCalledWith('/login')
      expect(mockLogger.error).not.toHaveBeenCalled()
    })
  })

  describe('parsing strategies', () => {
    it('should filter invalid objects from arrays in responses when using "filter" parsing strategy', async () => {
      const req = createMockRequest({
        method: 'GET',
        path: '/users'
      })
      const res = createMockResponse()

      const userSchema = z.object({
        name: z.string().min(1),
        email: z.email(),
        age: z.number()
      })

      const middleware = withValidators({
        method: 'get',
        path: '/users',
        response: {
          schema: z.array(userSchema),
          description: 'Array of user data',
          parsingStrategy: 'filter' // This should filter out invalid objects from response
        },
        loggerMessages: {
          onSuccess: 'Users fetched successfully',
          onError: 'Failed to fetch users'
        }
      })(async ({ send }) => {
        // Simulate service returning mixed valid/invalid data
        const rawData = [
          { name: 'John Doe', email: 'john@example.com', age: 30 }, // Valid
          { name: '', email: 'jane@example.com', age: 25 }, // Invalid: empty name
          { name: 'Bob Smith', email: 'invalid-email', age: 35 }, // Invalid: bad email
          { name: 'Alice Johnson', email: 'alice@example.com', age: 28 }, // Valid
          { name: 'Charlie Brown', email: 'charlie@example.com' }, // Invalid: missing age
          { name: 'Diana Prince', email: 'diana@example.com', age: 32 } // Valid
        ]

        // @ts-expect-error Testing invalid data handling
        return send(rawData)
      })

      await middleware(req, res, mockNext)

      // Should successfully return only the valid users
      expect(res.json).toHaveBeenCalledWith([
        { name: 'John Doe', email: 'john@example.com', age: 30 },
        { name: 'Alice Johnson', email: 'alice@example.com', age: 28 },
        { name: 'Diana Prince', email: 'diana@example.com', age: 32 }
      ])

      // Should log success since filtering worked - updated to match new structure
      expect(mockLogger.info).toHaveBeenCalledWith({
        message: 'Users fetched successfully',
        metadata: {
          route: '/users',
          method: 'GET',
          duration: expect.stringMatching(/\d+\.\d+ms/)
        },
        requestId: undefined,
        userId: undefined
      })
    })

    it('should handle empty arrays with filter parsing strategy in responses', async () => {
      const req = createMockRequest({
        method: 'GET',
        path: '/users'
      })
      const res = createMockResponse()

      const userSchema = z.object({
        name: z.string().min(1),
        email: z.email()
      })

      const middleware = withValidators({
        method: 'get',
        path: '/users',
        response: {
          schema: z.array(userSchema),
          description: 'Array of user data',
          parsingStrategy: 'filter'
        },
        loggerMessages: {
          onSuccess: 'Empty array returned successfully',
          onError: 'Failed to return empty array'
        }
      })(async ({ send }) => {
        return send([]) // Empty array
      })

      await middleware(req, res, mockNext)

      expect(res.json).toHaveBeenCalledWith([])
    })

    it('should handle arrays with all invalid objects using filter strategy in responses', async () => {
      const req = createMockRequest({
        method: 'GET',
        path: '/users'
      })
      const res = createMockResponse()

      const userSchema = z.object({
        name: z.string().min(1),
        email: z.email()
      })

      const middleware = withValidators({
        method: 'get',
        path: '/users',
        response: {
          schema: z.array(userSchema),
          description: 'Array of user data',
          parsingStrategy: 'filter'
        },
        loggerMessages: {
          onSuccess: 'All invalid objects filtered successfully',
          onError: 'Filtering failed'
        }
      })(async ({ send }) => {
        // Return all invalid objects
        const invalidData = [
          { name: '', email: 'invalid-email' }, // Invalid name and email
          { email: 'missing-name@example.com' }, // Missing name
          { name: 'Missing Email' }, // Missing email
          'not-an-object', // Not an object at all
          null, // Null value
          42 // Wrong type
        ]

        // @ts-expect-error Testing invalid data handling
        return send(invalidData)
      })

      await middleware(req, res, mockNext)

      // Should return empty array since all objects were invalid
      expect(res.json).toHaveBeenCalledWith([])
    })

    it('should fall back to strict validation for non-array data with filter strategy in responses', async () => {
      const req = createMockRequest({
        method: 'GET',
        path: '/user/123'
      })
      const res = createMockResponse()

      const userSchema = z.object({
        name: z.string().min(1),
        email: z.email()
      })

      const middleware = withValidators({
        method: 'get',
        path: '/user/123',
        response: {
          schema: userSchema, // Single object schema, not array
          description: 'Single user data',
          parsingStrategy: 'filter' // Should be ignored for non-arrays
        },
        loggerMessages: {
          onSuccess: 'Single user returned successfully',
          onError: 'Single user return failed'
        }
      })(async ({ send }) => {
        // Return invalid single object
        return send({ name: '', email: 'invalid-email' })
      })

      await middleware(req, res, mockNext)

      // Should fail validation since filter strategy doesn't apply to non-arrays
      expect(res.status).toHaveBeenCalledWith(500)
      expect(res.json).toHaveBeenCalledWith({
        type: 'ValidationError',
        error: 'Response payload validation failed',
        meta: {
          zodErrors: expect.stringMatching('Too small')
        }
      })
    })

    it('should work with complex nested schemas in array responses', async () => {
      const req = createMockRequest({
        method: 'GET',
        path: '/organizations'
      })
      const res = createMockResponse()

      const organizationSchema = z.object({
        name: z.string().min(1),
        users: z.array(
          z.object({
            name: z.string(),
            email: z.email()
          })
        ),
        settings: z.object({
          active: z.boolean(),
          tier: z.enum(['basic', 'premium', 'enterprise'])
        })
      })

      const middleware = withValidators({
        method: 'get',
        path: '/organizations',
        response: {
          schema: z.array(organizationSchema),
          description: 'Array of organization data',
          parsingStrategy: 'filter'
        },
        loggerMessages: {
          onSuccess: 'Organizations returned successfully',
          onError: 'Organization return failed'
        }
      })(async ({ send }) => {
        // Return mixed valid/invalid organization data
        const mixedData = [
          {
            name: 'Valid Org 1',
            users: [
              { name: 'John', email: 'john@example.com' },
              { name: 'Jane', email: 'jane@example.com' }
            ],
            settings: { active: true, tier: 'premium' }
          },
          {
            name: '', // Invalid: empty name
            users: [{ name: 'Bob', email: 'bob@example.com' }],
            settings: { active: true, tier: 'basic' }
          },
          {
            name: 'Valid Org 2',
            users: [{ name: 'Alice', email: 'alice@example.com' }],
            settings: { active: true, tier: 'enterprise' }
          }
        ]

        // @ts-expect-error Testing invalid data handling
        return send(mixedData)
      })

      await middleware(req, res, mockNext)

      // Should have filtered out the invalid organization
      expect(res.json).toHaveBeenCalledWith([
        {
          name: 'Valid Org 1',
          users: [
            { name: 'John', email: 'john@example.com' },
            { name: 'Jane', email: 'jane@example.com' }
          ],
          settings: { active: true, tier: 'premium' }
        },
        {
          name: 'Valid Org 2',
          users: [{ name: 'Alice', email: 'alice@example.com' }],
          settings: { active: true, tier: 'enterprise' }
        }
      ])
    })

    it('should maintain strict validation for request body even when response uses filter strategy', async () => {
      const req = createMockRequest({
        method: 'POST',
        path: '/process-users',
        body: [
          { name: 'John Doe', email: 'john@example.com' }, // Valid
          { name: '', email: 'invalid-email' } // Invalid - should cause request validation to fail
        ]
      })
      const res = createMockResponse()

      const userSchema = z.object({
        name: z.string().min(1),
        email: z.email()
      })

      const middleware = withValidators({
        method: 'post',
        path: '/process-users',
        body: {
          schema: z.array(userSchema),
          description: 'Array of users to process'
          // No parsingStrategy here - should use strict validation
        },
        response: {
          schema: z.array(userSchema),
          description: 'Processed users',
          parsingStrategy: 'filter' // Only applies to response
        },
        loggerMessages: {
          onSuccess: 'Users processed successfully',
          onError: 'User processing failed'
        }
      })(async ({ body, send }) => {
        // This handler should never be reached due to body validation failure
        return send(body)
      })

      await middleware(req, res, mockNext)

      // Should fail on request body validation (strict mode)
      expect(res.status).toHaveBeenCalledWith(400)
      expect(res.json).toHaveBeenCalledWith({
        type: 'ValidationError',
        error: 'Request body validation failed',
        meta: {
          zodErrors: expect.stringContaining('Too small')
        }
      })

      // Handler should not be reached, so success message should not be logged
      expect(mockLogger.info).not.toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Users processed successfully'
        })
      )
    })
  })
})
