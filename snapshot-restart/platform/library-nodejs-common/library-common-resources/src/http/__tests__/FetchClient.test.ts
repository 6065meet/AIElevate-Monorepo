import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FetchClient } from '../FetchClient'
import { FetchClientError } from '../FetchClientError'

// Mock fetch globally
global.fetch = vi.fn()

describe('FetchClient', () => {
  let fetchClient: FetchClient
  const mockFetch = vi.mocked(global.fetch)

  beforeEach(() => {
    fetchClient = new FetchClient()
    mockFetch.mockClear()
  })

  describe('HTTP Methods', () => {
    it('should perform GET request', async () => {
      const mockData = { id: 1, name: 'test' }
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: vi.fn().mockResolvedValue(mockData)
      } as unknown as Response)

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
        json: vi.fn().mockResolvedValue(responseData)
      } as unknown as Response)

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
        json: vi.fn().mockResolvedValue(null)
      } as unknown as Response)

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
        json: vi.fn().mockResolvedValue(errorResponse)
      } as unknown as Response)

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
      const interceptor = vi.fn(response => response)
      fetchClient.registerInterceptor(interceptor)

      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: vi.fn().mockResolvedValue({ data: 'test' })
      } as unknown as Response)

      await fetchClient.get('/test')

      expect(interceptor).toHaveBeenCalled()
    })

    it('should allow interceptors to throw custom errors', async () => {
      const customError = new Error('Custom interceptor error')
      const interceptor = vi.fn(() => {
        throw customError
      })

      fetchClient.registerInterceptor(interceptor)

      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: vi.fn().mockResolvedValue({ data: 'test' })
      } as unknown as Response)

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
        json: vi.fn().mockResolvedValue({})
      } as unknown as Response)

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
        json: vi.fn().mockResolvedValue({})
      } as unknown as Response)

      await fetchClient.post('/test', { data: 'test' })

      const [, options] = mockFetch.mock.calls[0]
      if (options) {
        const headers = options.headers as Headers
        expect(headers.get('Content-Type')).toBe('application/json')
      }
    })
  })
})
