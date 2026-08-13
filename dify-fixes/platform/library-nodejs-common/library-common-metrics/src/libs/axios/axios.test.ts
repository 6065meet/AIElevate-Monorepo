import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import axios, {
  type AxiosResponse,
  type AxiosStatic,
  type InternalAxiosRequestConfig
} from 'axios'
import { Counter, type CounterConfiguration } from 'prom-client'
import z from 'zod'
import { type AxiosStaticValidator, createAxiosWithValidation } from './axios'

// Mock axios
const mockAxios = {
  ...axios,
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
  patch: jest.fn()
} as unknown as AxiosStatic

// Mock response data
const createMockResponse = <T>(data: T): AxiosResponse<T> => ({
  data,
  status: 200,
  statusText: 'OK',
  headers: {},
  config: {} as InternalAxiosRequestConfig,
  request: {}
})

describe('createAxiosWithValidation', () => {
  it('should create an AxiosStaticValidator that extends AxiosStatic', () => {
    const axiosWithValidation = createAxiosWithValidation(mockAxios)

    expect(axiosWithValidation).toBeDefined()
    expect(typeof axiosWithValidation.getAndSafeParse).toBe('function')
    expect(typeof axiosWithValidation.postAndSafeParse).toBe('function')
    expect(typeof axiosWithValidation.getAndParse).toBe('function')
    expect(typeof axiosWithValidation.postAndParse).toBe('function')
  })

  it('should preserve original axios methods', () => {
    const axiosWithValidation = createAxiosWithValidation(mockAxios)

    expect(axiosWithValidation.get).toBe(mockAxios.get)
    expect(axiosWithValidation.post).toBe(mockAxios.post)
    expect(axiosWithValidation.put).toBe(mockAxios.put)
    expect(axiosWithValidation.delete).toBe(mockAxios.delete)
    expect(axiosWithValidation.patch).toBe(mockAxios.patch)
  })
})

describe('AxiosValidator', () => {
  let axiosWithValidation: AxiosStaticValidator

  const testSchema = z.object({
    id: z.number(),
    name: z.string(),
    email: z.string().email()
  })

  const validData = {
    id: 1,
    name: 'John Doe',
    email: 'john@example.com'
  }

  const invalidData = {
    id: 'not-a-number',
    name: 123,
    email: 'invalid-email'
  }

  const mockReqCounter = new Counter({
    name: 'test_req',
    help: 'test req counter'
  })
  mockReqCounter.labels = jest
    .fn()
    .mockReturnThis() as unknown as typeof mockReqCounter.labels
  mockReqCounter.inc = jest
    .fn()
    .mockReturnThis() as unknown as typeof mockReqCounter.inc

  const mockResCounter = new Counter({
    name: 'test_res',
    help: 'test res counter'
  })
  mockResCounter.labels = jest
    .fn()
    .mockReturnThis() as unknown as typeof mockResCounter.labels
  mockResCounter.inc = jest
    .fn()
    .mockReturnThis() as unknown as typeof mockResCounter.inc

  beforeEach(() => {
    jest.clearAllMocks()
    axiosWithValidation = createAxiosWithValidation(mockAxios)

    axiosWithValidation.reqErrorCounter = mockReqCounter
    axiosWithValidation.resErrorCounter = mockResCounter
  })

  describe('counter setters', () => {
    it('should not overwrite existing counters', () => {
      const newAxios = createAxiosWithValidation(mockAxios)
      const reqCounter = new Counter({
        name: 'req_set_test',
        help: 'req_set_test',
        labelNames: ['req_set_test']
      } satisfies CounterConfiguration<string>)
      const resCounter = new Counter({
        name: 'res_set_test',
        help: 'res_set_test',
        labelNames: ['res_set_test']
      } satisfies CounterConfiguration<string>)

      newAxios.reqErrorCounter = reqCounter
      newAxios.reqErrorCounter = resCounter // Should not overwrite

      newAxios.resErrorCounter = resCounter
      newAxios.resErrorCounter = reqCounter // Should not overwrite

      // Access the private fields to verify the first counter is preserved
      // Use reflection to access private properties without type casting
      expect(Reflect.get(newAxios, '_reqErrorCounter')).toBe(reqCounter)
      expect(Reflect.get(newAxios, '_resErrorCounter')).toBe(resCounter)
    })
  })

  describe('Safe parsing methods', () => {
    describe('getAndSafeParse', () => {
      it('should make GET request and validate response with valid data', async () => {
        const mockResponse = createMockResponse(validData)
        ;(mockAxios.get as jest.Mock) = jest
          .fn()
          .mockReturnValue(Promise.resolve(mockResponse))

        const result = await axiosWithValidation.getAndSafeParse(
          testSchema,
          '/api/users/1'
        )

        expect(mockAxios.get).toHaveBeenCalledWith('/api/users/1', undefined)
        expect(result).toBe(mockResponse)
        expect(mockResCounter.labels).not.toHaveBeenCalled()
        expect(mockResCounter.inc).not.toHaveBeenCalled()
      })

      it('should make GET request and increment counter for invalid response data', async () => {
        const mockResponse = createMockResponse(invalidData)
        ;(mockAxios.get as jest.Mock) = jest
          .fn()
          .mockReturnValue(Promise.resolve(mockResponse))

        const result = await axiosWithValidation.getAndSafeParse(
          testSchema,
          '/api/users/1',
          { headers: { Authorization: 'Bearer token' } }
        )

        expect(mockAxios.get).toHaveBeenCalledWith('/api/users/1', {
          headers: { Authorization: 'Bearer token' }
        })
        expect(result).toBe(mockResponse)
        expect(mockResCounter.labels).toHaveBeenCalledTimes(3) // 3 validation errors
        expect(mockResCounter.inc).toHaveBeenCalledTimes(3)
      })
    })

    describe('postAndSafeParse', () => {
      it('should make POST request with valid request and response data', async () => {
        const mockResponse = createMockResponse(validData)
        ;(mockAxios.post as jest.Mock) = jest
          .fn()
          .mockReturnValue(Promise.resolve(mockResponse))

        const result = await axiosWithValidation.postAndSafeParse(
          testSchema,
          testSchema,
          '/api/users',
          validData
        )

        expect(mockAxios.post).toHaveBeenCalledWith(
          '/api/users',
          validData,
          undefined
        )
        expect(result).toBe(mockResponse)
        expect(mockReqCounter.labels).not.toHaveBeenCalled()
        expect(mockResCounter.labels).not.toHaveBeenCalled()
      })

      it('should increment counters for invalid request and response data', async () => {
        const mockResponse = createMockResponse(invalidData)
        ;(mockAxios.post as jest.Mock) = jest
          .fn()
          .mockReturnValue(Promise.resolve(mockResponse))

        const result = await axiosWithValidation.postAndSafeParse(
          testSchema,
          testSchema,
          '/api/users',
          invalidData,
          { headers: { 'Content-Type': 'application/json' } }
        )

        expect(mockAxios.post).toHaveBeenCalledWith('/api/users', invalidData, {
          headers: { 'Content-Type': 'application/json' }
        })
        expect(result).toBe(mockResponse)
        expect(mockReqCounter.labels).toHaveBeenCalledTimes(3) // 3 request validation errors
        expect(mockReqCounter.inc).toHaveBeenCalledTimes(3)
        expect(mockResCounter.labels).toHaveBeenCalledTimes(3) // 3 response validation errors
        expect(mockResCounter.inc).toHaveBeenCalledTimes(3)
      })
    })

    describe('putAndSafeParse', () => {
      it('should make PUT request and validate both request and response', async () => {
        const mockResponse = createMockResponse(validData)
        ;(mockAxios.put as jest.Mock) = jest
          .fn()
          .mockReturnValue(Promise.resolve(mockResponse))

        const result = await axiosWithValidation.putAndSafeParse(
          testSchema,
          testSchema,
          '/api/users/1',
          validData
        )

        expect(mockAxios.put).toHaveBeenCalledWith(
          '/api/users/1',
          validData,
          undefined
        )
        expect(result).toBe(mockResponse)
        expect(mockReqCounter.labels).not.toHaveBeenCalled()
        expect(mockResCounter.labels).not.toHaveBeenCalled()
      })
    })

    describe('deleteAndSafeParse', () => {
      it('should make DELETE request and validate response', async () => {
        const mockResponse = createMockResponse(validData)
        ;(mockAxios.delete as jest.Mock) = jest
          .fn()
          .mockReturnValue(Promise.resolve(mockResponse))

        const result = await axiosWithValidation.deleteAndSafeParse(
          testSchema,
          '/api/users/1'
        )

        expect(mockAxios.delete).toHaveBeenCalledWith('/api/users/1', undefined)
        expect(result).toBe(mockResponse)
        expect(mockResCounter.labels).not.toHaveBeenCalled()
      })
    })

    describe('patchAndSafeParse', () => {
      it('should make PATCH request and validate both request and response', async () => {
        const mockResponse = createMockResponse(validData)
        ;(mockAxios.patch as jest.Mock) = jest
          .fn()
          .mockReturnValue(Promise.resolve(mockResponse))

        const result = await axiosWithValidation.patchAndSafeParse(
          testSchema,
          testSchema,
          '/api/users/1',
          { name: 'Updated Name' }
        )

        expect(mockAxios.patch).toHaveBeenCalledWith(
          '/api/users/1',
          { name: 'Updated Name' },
          undefined
        )
        expect(result).toBe(mockResponse)
      })
    })
  })

  describe('Strict parsing methods', () => {
    describe('getAndParse', () => {
      it('should make GET request and parse valid response', async () => {
        const mockResponse = createMockResponse(validData)
        ;(mockAxios.get as jest.Mock) = jest
          .fn()
          .mockReturnValue(Promise.resolve(mockResponse))

        const result = await axiosWithValidation.getAndParse(
          testSchema,
          '/api/users/1',
          { headers: { Accept: 'application/json' } }
        )

        expect(mockAxios.get).toHaveBeenCalledWith('/api/users/1', {
          headers: { Accept: 'application/json' }
        })
        expect(result).toBe(mockResponse)
        expect(mockResCounter.labels).not.toHaveBeenCalled()
      })

      it('should throw ZodError and increment counter for invalid response', async () => {
        const mockResponse = createMockResponse(invalidData)
        ;(mockAxios.get as jest.Mock) = jest
          .fn()
          .mockReturnValue(Promise.resolve(mockResponse))

        await expect(
          axiosWithValidation.getAndParse(testSchema, '/api/users/1', {})
        ).rejects.toThrow()

        expect(mockResCounter.labels).toHaveBeenCalledTimes(3)
        expect(mockResCounter.inc).toHaveBeenCalledTimes(3)
      })
    })

    describe('postAndParse', () => {
      it('should make POST request with strict validation', async () => {
        const mockResponse = createMockResponse(validData)
        ;(mockAxios.post as jest.Mock) = jest
          .fn()
          .mockReturnValue(Promise.resolve(mockResponse))

        const result = await axiosWithValidation.postAndParse(
          testSchema,
          testSchema,
          '/api/users',
          validData
        )

        expect(mockAxios.post).toHaveBeenCalledWith(
          '/api/users',
          validData,
          undefined
        )
        expect(result).toBe(mockResponse)
        expect(mockReqCounter.labels).not.toHaveBeenCalled()
        expect(mockResCounter.labels).not.toHaveBeenCalled()
      })

      it('should throw for invalid request data', async () => {
        await expect(
          axiosWithValidation.postAndParse(
            testSchema,
            testSchema,
            '/api/users',
            invalidData
          )
        ).rejects.toThrow()

        expect(mockReqCounter.labels).toHaveBeenCalledTimes(3)
        expect(mockReqCounter.inc).toHaveBeenCalledTimes(3)
        expect(mockAxios.post).not.toHaveBeenCalled()
      })
    })

    describe('putAndParse', () => {
      it('should make PUT request with strict validation', async () => {
        const mockResponse = createMockResponse(validData)
        ;(mockAxios.put as jest.Mock) = jest
          .fn()
          .mockReturnValue(Promise.resolve(mockResponse))

        const result = await axiosWithValidation.putAndParse(
          testSchema,
          testSchema,
          '/api/users/1',
          validData
        )

        expect(mockAxios.put).toHaveBeenCalledWith(
          '/api/users/1',
          validData,
          undefined
        )
        expect(result).toBe(mockResponse)
        expect(mockReqCounter.labels).not.toHaveBeenCalled()
        expect(mockResCounter.labels).not.toHaveBeenCalled()
      })

      it('should throw for invalid request data', async () => {
        await expect(
          axiosWithValidation.putAndParse(
            testSchema,
            testSchema,
            '/api/users/1',
            invalidData
          )
        ).rejects.toThrow()

        expect(mockReqCounter.labels).toHaveBeenCalledTimes(3)
        expect(mockReqCounter.inc).toHaveBeenCalledTimes(3)
        expect(mockAxios.put).not.toHaveBeenCalled()
      })
    })

    describe('deleteAndParse', () => {
      it('should make DELETE request with strict validation', async () => {
        const mockResponse = createMockResponse(validData)
        ;(mockAxios.delete as jest.Mock) = jest
          .fn()
          .mockReturnValue(Promise.resolve(mockResponse))

        const result = await axiosWithValidation.deleteAndParse(
          testSchema,
          '/api/users/1'
        )

        expect(mockAxios.delete).toHaveBeenCalledWith('/api/users/1', undefined)
        expect(result).toBe(mockResponse)
        expect(mockResCounter.labels).not.toHaveBeenCalled()
      })
    })

    describe('patchAndParse', () => {
      it('should make PATCH request with strict validation', async () => {
        const mockResponse = createMockResponse(validData)
        ;(mockAxios.patch as jest.Mock) = jest
          .fn()
          .mockReturnValue(Promise.resolve(mockResponse))

        const result = await axiosWithValidation.patchAndParse(
          testSchema,
          testSchema,
          '/api/users/1',
          validData
        )

        expect(mockAxios.patch).toHaveBeenCalledWith(
          '/api/users/1',
          validData,
          undefined
        )
        expect(result).toBe(mockResponse)
        expect(mockReqCounter.labels).not.toHaveBeenCalled()
        expect(mockResCounter.labels).not.toHaveBeenCalled()
      })
    })
  })

  describe('Error handling', () => {
    it('should propagate axios errors in safe methods', async () => {
      const axiosError = new Error('Network error')
      ;(mockAxios.get as jest.Mock) = jest
        .fn()
        .mockReturnValue(Promise.reject(axiosError))

      await expect(
        axiosWithValidation.getAndSafeParse(testSchema, '/api/users/1')
      ).rejects.toThrow('Network error')
    })

    it('should propagate axios errors in strict methods', async () => {
      const axiosError = new Error('Network error')
      ;(mockAxios.post as jest.Mock) = jest
        .fn()
        .mockReturnValue(Promise.reject(axiosError))

      await expect(
        axiosWithValidation.postAndParse(
          testSchema,
          testSchema,
          '/api/users',
          validData
        )
      ).rejects.toThrow('Network error')
    })
  })

  describe('Schema edge cases', () => {
    it('should work with simple string schema', async () => {
      const stringSchema = z.string()
      const mockResponse = createMockResponse('hello world')
      ;(mockAxios.get as jest.Mock) = jest
        .fn()
        .mockReturnValue(Promise.resolve(mockResponse))

      const result = await axiosWithValidation.getAndSafeParse(
        stringSchema,
        '/api/message'
      )

      expect(result).toBe(mockResponse)
      expect(mockResCounter.labels).not.toHaveBeenCalled()
    })

    it('should work with array schema', async () => {
      const arraySchema = z.array(z.number())
      const mockResponse = createMockResponse([1, 2, 3, 4, 5])
      ;(mockAxios.get as jest.Mock) = jest
        .fn()
        .mockReturnValue(Promise.resolve(mockResponse))

      const result = await axiosWithValidation.getAndSafeParse(
        arraySchema,
        '/api/numbers'
      )

      expect(result).toBe(mockResponse)
      expect(mockResCounter.labels).not.toHaveBeenCalled()
    })

    it('should handle complex nested schemas', async () => {
      const nestedSchema = z.object({
        user: z.object({
          profile: z.object({
            name: z.string(),
            settings: z.object({
              theme: z.enum(['light', 'dark']),
              notifications: z.boolean()
            })
          })
        }),
        metadata: z.array(z.string())
      })

      const validNestedData = {
        user: {
          profile: {
            name: 'John',
            settings: {
              theme: 'dark' as const,
              notifications: true
            }
          }
        },
        metadata: ['tag1', 'tag2']
      }

      const mockResponse = createMockResponse(validNestedData)
      ;(mockAxios.get as jest.Mock) = jest
        .fn()
        .mockReturnValue(Promise.resolve(mockResponse))

      const result = await axiosWithValidation.getAndSafeParse(
        nestedSchema,
        '/api/user-profile'
      )

      expect(result).toBe(mockResponse)
      expect(mockResCounter.labels).not.toHaveBeenCalled()
    })
  })

  describe('Methods without counters', () => {
    it('should work when no counters are set', async () => {
      const newAxios = createAxiosWithValidation(mockAxios)
      const mockResponse = createMockResponse(invalidData)
      ;(mockAxios.get as jest.Mock) = jest
        .fn()
        .mockReturnValue(Promise.resolve(mockResponse))

      // Should not throw even with invalid data when using safe methods
      const result = await newAxios.getAndSafeParse(testSchema, '/api/users/1')
      expect(result).toBe(mockResponse)
    })

    it('should still throw with strict methods when no counters are set', async () => {
      const newAxios = createAxiosWithValidation(mockAxios)

      await expect(
        newAxios.postAndParse(testSchema, testSchema, '/api/users', invalidData)
      ).rejects.toThrow()
    })
  })
})
