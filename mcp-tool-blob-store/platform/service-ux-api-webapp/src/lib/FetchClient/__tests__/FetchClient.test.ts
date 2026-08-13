import {
  AuthenticationError,
  BadGatewayError,
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'
import { FetchClientError } from '../FetchClientError'
import { FetchClient } from '../index'
import {
  createAuthenticationErrorInterceptor,
  createBadGatewayErrorInterceptor,
  createNotFoundErrorInterceptor,
  createServiceUnavailableInterceptor,
  createValidationErrorInterceptor
} from '../interceptors'

// Mock fetch globally
global.fetch = jest.fn()

// Use fake timers to prevent open handles
jest.useFakeTimers()

describe('FetchClient', () => {
  let fetchClient: FetchClient
  const mockFetch = global.fetch as jest.MockedFunction<typeof fetch>

  beforeEach(() => {
    fetchClient = new FetchClient()
    mockFetch.mockClear()
    jest.clearAllTimers()
  })

  afterAll(() => {
    jest.useRealTimers()
  })

  describe('HTTP Methods', () => {
    it('should perform GET request', async () => {
      const mockData = { id: 1, name: 'test' }
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue(mockData)
      } as any)

      const result = await fetchClient.get('/test')

      expect(mockFetch).toHaveBeenCalledWith('/test', {
        method: 'GET',
        headers: expect.any(Headers)
      })
      expect(result.data).toEqual(mockData)
      expect(result.status).toBe(200)
    })

    it('should perform POST request with data', async () => {
      const requestData = { name: 'test' }
      const responseData = { id: 1, ...requestData }

      mockFetch.mockResolvedValue({
        ok: true,
        status: 201,
        statusText: 'Created',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue(responseData)
      } as any)

      const result = await fetchClient.post('/test', requestData)

      expect(mockFetch).toHaveBeenCalledWith('/test', {
        method: 'POST',
        headers: expect.any(Headers),
        body: JSON.stringify(requestData)
      })
      expect(result.data).toEqual(responseData)
    })

    it('should perform DELETE request with body', async () => {
      const deleteData = { ids: [1, 2, 3] }
      mockFetch.mockResolvedValue({
        ok: true,
        status: 204,
        statusText: 'No Content',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue(null)
      } as any)

      await fetchClient.delete('/test/bulk', deleteData)

      expect(mockFetch).toHaveBeenCalledWith('/test/bulk', {
        method: 'DELETE',
        headers: expect.any(Headers),
        body: JSON.stringify(deleteData)
      })
    })
  })

  describe('Error Handling', () => {
    it('should throw FetchClientError for 4xx/5xx status codes', async () => {
      const errorResponse = { error: 'Not found' }
      mockFetch.mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue(errorResponse)
      } as any)

      await expect(fetchClient.get('/test')).rejects.toThrow(FetchClientError)
      await expect(fetchClient.get('/test')).rejects.toThrow(
        'Request failed with status code 404'
      )
    })

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValue(new Error('Network Error'))

      // Network errors are re-thrown directly due to isInterceptorError flag
      await expect(fetchClient.get('/test')).rejects.toThrow('Network Error')
    })

    it('should handle timeout errors', async () => {
      const abortError = new Error('timeout')
      Object.defineProperty(abortError, 'name', { value: 'AbortError' })
      mockFetch.mockRejectedValue(abortError)

      // The error is re-thrown directly due to isInterceptorError flag
      await expect(fetchClient.get('/test', { timeout: 1000 })).rejects.toThrow(
        'timeout'
      )
    })
  })

  describe('Interceptors', () => {
    it('should register and use response interceptors', async () => {
      const interceptor = jest.fn(response => response)
      fetchClient.registerInterceptor(interceptor)

      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ data: 'test' })
      } as any)

      await fetchClient.get('/test')

      expect(interceptor).toHaveBeenCalled()
    })

    it('should allow interceptors to throw custom errors', async () => {
      const customError = new Error('Custom interceptor error')
      const interceptor = jest.fn(() => {
        throw customError
      })

      fetchClient.registerInterceptor(interceptor)

      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ data: 'test' })
      } as any)

      await expect(fetchClient.get('/test')).rejects.toThrow(customError)
    })
  })

  describe('Request Configuration', () => {
    it('should handle custom headers', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({})
      } as any)

      await fetchClient.get('/test', {
        headers: { Authorization: 'Bearer token123' }
      })

      const [, options] = mockFetch.mock.calls[0]
      if (options) {
        const headers = options.headers as Headers
        expect(headers.get('Authorization')).toBe('Bearer token123')
      }
    })

    it('should set Content-Type for JSON requests', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({})
      } as any)

      await fetchClient.post('/test', { data: 'test' })

      const [, options] = mockFetch.mock.calls[0]
      if (options) {
        const headers = options.headers as Headers
        expect(headers.get('Content-Type')).toBe('application/json')
      }
    })
  })

  describe('ServiceUnavailableInterceptor', () => {
    const environment = createTestEnvironment()

    beforeEach(() => {
      fetchClient.registerInterceptor(
        createServiceUnavailableInterceptor(environment)
      )
    })

    it('should not throw for regular 503 errors', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ message: 'Generic error' })
      } as any)

      await expect(fetchClient.get('/test')).rejects.toThrow(FetchClientError)
    })
  })

  describe('ValidationErrorInterceptor', () => {
    const environment = createTestEnvironment()

    beforeEach(() => {
      fetchClient.registerInterceptor(
        createValidationErrorInterceptor(environment)
      )
    })

    it('should throw ValidationError for 400 status with detail', async () => {
      const errorDetail = 'Invalid input parameters'
      mockFetch.mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ detail: errorDetail })
      } as any)

      await expect(fetchClient.get('/test')).rejects.toThrow(ValidationError)
      await expect(fetchClient.get('/test')).rejects.toThrow(errorDetail)
    })

    it('should throw ValidationError with default message when detail is missing', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ message: 'Some other field' })
      } as any)

      await expect(fetchClient.get('/test')).rejects.toThrow(ValidationError)
      await expect(fetchClient.get('/test')).rejects.toThrow('Validation error')
    })

    it('should not throw ValidationError for non-400 status codes', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ detail: 'Not found' })
      } as any)

      await expect(fetchClient.get('/test')).rejects.toThrow(FetchClientError)
      await expect(fetchClient.get('/test')).rejects.not.toThrow(
        ValidationError
      )
    })

    it('should pass through successful responses', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ data: 'success' })
      } as any)

      const result = await fetchClient.get('/test')
      expect(result.status).toBe(200)
      expect(result.data).toEqual({ data: 'success' })
    })
  })

  describe('AuthenticationErrorInterceptor', () => {
    const environment = createTestEnvironment()

    beforeEach(() => {
      fetchClient.registerInterceptor(
        createAuthenticationErrorInterceptor(environment)
      )
    })

    it('should throw AuthenticationError for 401 status with detail', async () => {
      const errorDetail = 'Invalid credentials'
      mockFetch.mockResolvedValue({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ detail: errorDetail })
      } as any)

      await expect(fetchClient.get('/test')).rejects.toThrow(
        AuthenticationError
      )
      await expect(fetchClient.get('/test')).rejects.toThrow(errorDetail)
    })

    it('should throw AuthenticationError with default message when detail is missing', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ message: 'Some other field' })
      } as any)

      await expect(fetchClient.get('/test')).rejects.toThrow(
        AuthenticationError
      )
      await expect(fetchClient.get('/test')).rejects.toThrow(
        'Authentication error'
      )
    })

    it('should not throw AuthenticationError for non-401 status codes', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 403,
        statusText: 'Forbidden',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ detail: 'Forbidden' })
      } as any)

      await expect(fetchClient.get('/test')).rejects.toThrow(FetchClientError)
      await expect(fetchClient.get('/test')).rejects.not.toThrow(
        AuthenticationError
      )
    })

    it('should pass through successful responses', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ data: 'success' })
      } as any)

      const result = await fetchClient.get('/test')
      expect(result.status).toBe(200)
      expect(result.data).toEqual({ data: 'success' })
    })
  })

  describe('NotFoundErrorInterceptor', () => {
    const environment = createTestEnvironment()

    beforeEach(() => {
      fetchClient.registerInterceptor(
        createNotFoundErrorInterceptor(environment)
      )
    })

    it('should throw NotFoundError for 404 status with detail', async () => {
      const errorDetail = 'Resource not found'
      mockFetch.mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ detail: errorDetail })
      } as any)

      await expect(fetchClient.get('/test')).rejects.toThrow(NotFoundError)
      await expect(fetchClient.get('/test')).rejects.toThrow(errorDetail)
    })

    it('should throw NotFoundError with default message when detail is missing', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ message: 'Some other field' })
      } as any)

      await expect(fetchClient.get('/test')).rejects.toThrow(NotFoundError)
      await expect(fetchClient.get('/test')).rejects.toThrow('Not Found error')
    })

    it('should not throw NotFoundError for non-404 status codes', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ detail: 'Bad request' })
      } as any)

      await expect(fetchClient.get('/test')).rejects.toThrow(FetchClientError)
      await expect(fetchClient.get('/test')).rejects.not.toThrow(NotFoundError)
    })

    it('should pass through successful responses', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ data: 'success' })
      } as any)

      const result = await fetchClient.get('/test')
      expect(result.status).toBe(200)
      expect(result.data).toEqual({ data: 'success' })
    })
  })

  describe('BadGatewayErrorInterceptor', () => {
    const environment = createTestEnvironment()

    beforeEach(() => {
      fetchClient.registerInterceptor(
        createBadGatewayErrorInterceptor(environment)
      )
    })

    it('should throw BadGatewayError for 502 status with detail', async () => {
      const errorDetail = 'Upstream service error'
      mockFetch.mockResolvedValue({
        ok: false,
        status: 502,
        statusText: 'Bad Gateway',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ detail: errorDetail })
      } as any)

      await expect(fetchClient.get('/test')).rejects.toThrow(BadGatewayError)
      await expect(fetchClient.get('/test')).rejects.toThrow(errorDetail)
    })

    it('should throw BadGatewayError with default message when detail is missing', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 502,
        statusText: 'Bad Gateway',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ message: 'Some other field' })
      } as any)

      await expect(fetchClient.get('/test')).rejects.toThrow(BadGatewayError)
      await expect(fetchClient.get('/test')).rejects.toThrow(
        'Bad Gateway error'
      )
    })

    it('should not throw BadGatewayError for non-502 status codes', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ detail: 'Service unavailable' })
      } as any)

      await expect(fetchClient.get('/test')).rejects.toThrow(FetchClientError)
      await expect(fetchClient.get('/test')).rejects.not.toThrow(
        BadGatewayError
      )
    })

    it('should pass through successful responses', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: jest.fn().mockResolvedValue({ data: 'success' })
      } as any)

      const result = await fetchClient.get('/test')
      expect(result.status).toBe(200)
      expect(result.data).toEqual({ data: 'success' })
    })
  })
})
