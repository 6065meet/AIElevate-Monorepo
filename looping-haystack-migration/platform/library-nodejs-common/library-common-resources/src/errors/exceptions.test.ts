import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  AuthenticationError,
  BadGatewayError,
  getExceptionMessage,
  InternalServerError,
  NotImplementedError,
  ValidationError
} from './exceptions'

describe('ValidationError', () => {
  it('should create error with correct properties', () => {
    const error = new ValidationError('Validation failed')

    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe('Validation failed')
    expect(error.name).toBe('ValidationError')
    expect(error.type).toBe('ValidationError')
    expect(error.status).toBe(400)
  })

  it('should handle Zod errors', () => {
    const schema = z.object({ name: z.string().min(1) })
    const result = schema.safeParse({ name: '' })

    if (!result.success) {
      const error = new ValidationError('Validation failed', result.error)
      expect(error.zodErrors).toBeDefined()
      expect(error.getZodErrors()).toBeTruthy()

      const routeError = error.getRouteError()
      expect(routeError.meta?.zodErrors).toBeDefined()
    }
  })
})

describe('AuthenticationError', () => {
  it('should create error with correct properties', () => {
    const error = new AuthenticationError('Authentication failed')

    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe('Authentication failed')
    expect(error.name).toBe('AuthenticationError')
    expect(error.type).toBe('Unauthenticated')
    expect(error.status).toBe(401)
  })

  it('should return default route error', () => {
    const error = new AuthenticationError('Test')
    const routeError = error.getRouteError()

    expect(routeError).toEqual({
      type: 'Unauthenticated',
      error: 'Test'
    })
  })

  it('should include responseStatus and meta when provided', () => {
    const error = new AuthenticationError('Test', {
      status: 'es_connection_lost',
      meta: { reason: 'token expired' }
    })
    const routeError = error.getRouteError()

    expect(routeError).toEqual({
      type: 'Unauthenticated',
      error: 'Test',
      status: 'es_connection_lost',
      meta: { reason: 'token expired' }
    })
  })

  it('should handle optional parameters', () => {
    const error = new AuthenticationError()

    expect(error.message).toBe('AuthenticationError')
    expect(error.responseStatus).toBeUndefined()
    expect(error.meta).toBeUndefined()
  })
})

describe('InternalServerError', () => {
  it('should create error with correct properties', () => {
    const error = new InternalServerError('Server error')

    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe('Server error')
    expect(error.type).toBe('InternalServerError')
    expect(error.status).toBe(500)
  })

  it('should return default route error', () => {
    const error = new InternalServerError('Test')
    const routeError = error.getRouteError()

    expect(routeError).toEqual({
      type: 'InternalServerError',
      error: 'Test'
    })
  })

  it('should return default route error with stack trace', () => {
    const error = new InternalServerError('Test')
    const routeError = error.getRouteError({
      showStackTrace: true
    })

    expect(routeError).toEqual({
      type: 'InternalServerError',
      error: 'Test',
      meta: {
        stack: expect.any(String)
      }
    })
  })
})

describe('NotImplementedError', () => {
  it('should create error with correct properties', () => {
    const error = new NotImplementedError('Not ready')

    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe('Not ready')
    expect(error.type).toBe('NotImplemented')
    expect(error.status).toBe(501)
  })

  it('should return default route error', () => {
    const error = new NotImplementedError('Test')
    const routeError = error.getRouteError()

    expect(routeError).toEqual({
      type: 'NotImplemented',
      error: 'Test'
    })
  })
})

describe('BadGatewayError', () => {
  it('should create error with correct properties', () => {
    const error = new BadGatewayError('Gateway error')

    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe('Gateway error')
    expect(error.name).toBe('BadGatewayError')
    expect(error.type).toBe('BadGateway')
    expect(error.status).toBe(502)
  })

  it('should return default route error', () => {
    const error = new BadGatewayError('Test')
    const routeError = error.getRouteError()

    expect(routeError).toEqual({
      type: 'BadGateway',
      error: 'Test'
    })
  })

  it('should include responseStatus and meta when provided', () => {
    const error = new BadGatewayError('Test', {
      status: 'es_connection_lost',
      meta: { upstream: 'service-name' }
    })
    const routeError = error.getRouteError()

    expect(routeError).toEqual({
      type: 'BadGateway',
      error: 'Test',
      status: 'es_connection_lost',
      meta: { upstream: 'service-name' }
    })
  })

  it('should handle optional parameters', () => {
    const error = new BadGatewayError()

    expect(error.message).toBe('BadGatewayError')
    expect(error.responseStatus).toBeUndefined()
    expect(error.meta).toBeUndefined()
  })
})

describe('getExceptionMessage', () => {
  it('should extract message from Error instances', () => {
    const error = new Error('Test message')
    expect(getExceptionMessage(error)).toBe('Test message')
  })

  it('should return fallback for non-Error objects', () => {
    expect(getExceptionMessage('string')).toBe('Unknown error occurred')
    expect(getExceptionMessage(null)).toBe('Unknown error occurred')
    expect(getExceptionMessage(42)).toBe('Unknown error occurred')
  })

  it('should use custom fallback', () => {
    expect(getExceptionMessage('test', 'Custom fallback')).toBe(
      'Custom fallback'
    )
  })
})
