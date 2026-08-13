import type { Counter } from 'prom-client'
import { describe, expect, it, vi } from 'vitest'
import z from 'zod'
import { safeParsePayload, strictParsePayload } from './parsePayload'

describe('safeParsePayload', () => {
  const testSchema = z.object({
    name: z.string(),
    age: z.number(),
    email: z.string().email()
  })

  it('should return successful validation result for valid data', () => {
    const validData = {
      name: 'John Doe',
      age: 30,
      email: 'john@example.com'
    }

    const result = safeParsePayload(testSchema, validData)
    expect(result).toBeDefined()
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toEqual(validData)
    }
  })

  it('should return error result for invalid data', () => {
    const invalidData = {
      name: 123, // should be string
      age: 'thirty', // should be number
      email: 'invalid-email' // should be valid email
    }

    const result = safeParsePayload(testSchema, invalidData)
    expect(result).toBeDefined()
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toHaveLength(3)
    }
  })

  it('should increment error counter for validation errors when counter is provided', () => {
    const mockCounter = {
      labels: vi.fn().mockReturnThis(),
      inc: vi.fn().mockReturnThis()
    } as unknown as Counter

    const invalidData = {
      name: 123,
      age: 'thirty',
      email: 'invalid-email'
    }

    safeParsePayload(testSchema, invalidData, mockCounter)

    expect(mockCounter.labels).toHaveBeenCalledTimes(3)
    expect(mockCounter.inc).toHaveBeenCalledTimes(3)
  })

  it('should not increment error counter for valid data even when counter is provided', () => {
    const mockCounter = {
      labels: vi.fn().mockReturnThis(),
      inc: vi.fn().mockReturnThis()
    } as unknown as Counter

    const validData = {
      name: 'John Doe',
      age: 30,
      email: 'john@example.com'
    }

    safeParsePayload(testSchema, validData, mockCounter)

    expect(mockCounter.labels).not.toHaveBeenCalled()
    expect(mockCounter.inc).not.toHaveBeenCalled()
  })

  it('should handle validation errors without counter', () => {
    const invalidData = {
      name: 123,
      age: 'thirty'
    }

    const result = safeParsePayload(testSchema, invalidData)
    expect(result).toBeDefined()
    expect(result.success).toBe(false)
  })

  it('should work with simple schemas', () => {
    const stringSchema = z.string()

    const validResult = safeParsePayload(stringSchema, 'hello')
    expect(validResult.success).toBe(true)

    const invalidResult = safeParsePayload(stringSchema, 123)
    expect(invalidResult.success).toBe(false)
  })
})

describe('strictParsePayload', () => {
  const testSchema = z.object({
    name: z.string(),
    age: z.number(),
    email: z.string().email()
  })

  it('should return parsed data for valid input', () => {
    const validData = {
      name: 'John Doe',
      age: 30,
      email: 'john@example.com'
    }

    const result = strictParsePayload(testSchema, validData)
    expect(result).toEqual(validData)
  })

  it('should throw ZodError for invalid data', () => {
    const invalidData = {
      name: 123,
      age: 'thirty',
      email: 'invalid-email'
    }

    expect(() => {
      strictParsePayload(testSchema, invalidData)
    }).toThrow(z.ZodError)
  })

  it('should increment error counter and throw for validation errors when counter is provided', () => {
    const mockCounter = {
      labels: vi.fn().mockReturnThis(),
      inc: vi.fn().mockReturnThis()
    } as unknown as Counter

    const invalidData = {
      name: 123,
      age: 'thirty',
      email: 'invalid-email'
    }

    expect(() => {
      strictParsePayload(testSchema, invalidData, mockCounter)
    }).toThrow(z.ZodError)

    expect(mockCounter.labels).toHaveBeenCalledTimes(3)
    expect(mockCounter.inc).toHaveBeenCalledTimes(3)
  })

  it('should not increment error counter for valid data even when counter is provided', () => {
    const mockCounter = {
      labels: vi.fn().mockReturnThis(),
      inc: vi.fn().mockReturnThis()
    } as unknown as Counter

    const validData = {
      name: 'John Doe',
      age: 30,
      email: 'john@example.com'
    }

    const result = strictParsePayload(testSchema, validData, mockCounter)
    expect(result).toEqual(validData)
    expect(mockCounter.labels).not.toHaveBeenCalled()
    expect(mockCounter.inc).not.toHaveBeenCalled()
  })

  it('should handle validation errors without counter', () => {
    const invalidData = {
      name: 123,
      age: 'thirty'
    }

    expect(() => {
      strictParsePayload(testSchema, invalidData)
    }).toThrow(z.ZodError)
  })

  it('should work with simple schemas', () => {
    const stringSchema = z.string()

    const result = strictParsePayload(stringSchema, 'hello')
    expect(result).toBe('hello')

    expect(() => {
      strictParsePayload(stringSchema, 123)
    }).toThrow(z.ZodError)
  })

  it('should handle nested validation errors correctly', () => {
    const nestedSchema = z.object({
      user: z.object({
        profile: z.object({
          name: z.string(),
          settings: z.object({
            theme: z.enum(['light', 'dark'])
          })
        })
      })
    })

    const mockCounter = {
      labels: vi.fn().mockReturnThis(),
      inc: vi.fn().mockReturnThis()
    } as unknown as Counter

    const invalidData = {
      user: {
        profile: {
          name: 123, // should be string
          settings: {
            theme: 'blue' // should be 'light' or 'dark'
          }
        }
      }
    }

    expect(() => {
      strictParsePayload(nestedSchema, invalidData, mockCounter)
    }).toThrow(z.ZodError)

    expect(mockCounter.labels).toHaveBeenCalledTimes(2)
    expect(mockCounter.inc).toHaveBeenCalledTimes(2)
  })

  it('should rethrow non-ZodError exceptions without incrementing counter', () => {
    const mockSchema = {
      parse: vi.fn().mockImplementation(() => {
        throw new Error('Non-Zod error')
      })
    } as unknown as z.ZodTypeAny

    const mockCounter = {
      labels: vi.fn().mockReturnThis(),
      inc: vi.fn().mockReturnThis()
    } as unknown as Counter

    expect(() => {
      strictParsePayload(mockSchema, {}, mockCounter)
    }).toThrow('Non-Zod error')

    expect(mockCounter.labels).not.toHaveBeenCalled()
    expect(mockCounter.inc).not.toHaveBeenCalled()
  })
})

describe('error counter behavior', () => {
  it('should call counter.labels with correct parameters for safeParsePayload', () => {
    const mockCounter = {
      labels: vi.fn().mockReturnThis(),
      inc: vi.fn().mockReturnThis()
    } as unknown as Counter

    const schema = z.object({ name: z.string() })
    const invalidData = { name: 123 }

    safeParsePayload(schema, invalidData, mockCounter)

    expect(mockCounter.labels).toHaveBeenCalledWith(
      'object', // schema name for object schema
      'name', // field path
      'invalid_type' // zod error code
    )
  })

  it('should call counter.labels with correct parameters for strictParsePayload', () => {
    const mockCounter = {
      labels: vi.fn().mockReturnThis(),
      inc: vi.fn().mockReturnThis()
    } as unknown as Counter

    const schema = z.object({ email: z.string().email() })
    const invalidData = { email: 'invalid' }

    expect(() => {
      strictParsePayload(schema, invalidData, mockCounter)
    }).toThrow()

    expect(mockCounter.labels).toHaveBeenCalledWith(
      'object', // schema name for object schema
      'email', // field path
      'invalid_format' // zod error code for email validation
    )
  })
})
