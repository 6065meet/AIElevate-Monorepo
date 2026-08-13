import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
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
