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

    it('should perform PATCH request with data', async () => {
      const patchData = { enabled: false }
      const responseData = { success: true }

      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: vi.fn().mockResolvedValue(responseData)
      } as unknown as Response)

      const result = await fetchClient.patch('/test/settings', patchData)

      expect(mockFetch).toHaveBeenCalledWith('/test/settings', {
        method: 'PATCH',
        headers: expect.any(Headers),
        body: JSON.stringify(patchData)
      })
      expect(result.data).toEqual(responseData)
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

      await expect(fetchClient.get('/test')).rejects.toThrow(FetchClientError)
      await expect(fetchClient.get('/test')).rejects.toThrow('Network Error')

      try {
        await fetchClient.get('/test')
      } catch (error) {
        expect(error).toBeInstanceOf(FetchClientError)
        if (error instanceof FetchClientError) {
          expect(error.isFetchClientError).toBe(true)
          expect(error.config).toEqual({})
          expect(error.response).toBeUndefined()
        }
      }
    })

    it('should handle timeout errors', async () => {
      const abortError = new Error('timeout')
      Object.defineProperty(abortError, 'name', { value: 'AbortError' })
      mockFetch.mockRejectedValue(abortError)

      await expect(fetchClient.get('/test', { timeout: 1000 })).rejects.toThrow(
        FetchClientError
      )
      await expect(fetchClient.get('/test', { timeout: 1000 })).rejects.toThrow(
        'timeout of 1000ms exceeded'
      )

      try {
        await fetchClient.get('/test', { timeout: 1000 })
      } catch (error) {
        expect(error).toBeInstanceOf(FetchClientError)
        if (error instanceof FetchClientError) {
          expect(error.isFetchClientError).toBe(true)
          expect(error.config).toEqual({ timeout: 1000 })
          expect(error.response).toBeUndefined()
        }
      }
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

    it('should map withCredentials to credentials include', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        json: vi.fn().mockResolvedValue({})
      } as unknown as Response)

      await fetchClient.get('/test', { withCredentials: true })

      const [, options] = mockFetch.mock.calls[0]
      expect(options?.credentials).toBe('include')
    })

    it('should return raw stream body for successful stream responses', async () => {
      const streamBody = new ReadableStream()

      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        body: streamBody
      } as unknown as Response)

      const result = await fetchClient.get('/stream', {
        responseType: 'stream'
      })

      expect(result.data).toBe(streamBody)
    })

    it('should parse error payload for stream responses with non-2xx status', async () => {
      const errorPayload = { detail: 'Bad stream request' }

      mockFetch.mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        headers: new Headers({ 'content-type': 'application/json' }),
        json: vi.fn().mockResolvedValue(errorPayload)
      } as unknown as Response)

      await expect(
        fetchClient.get('/stream-error', { responseType: 'stream' })
      ).rejects.toThrow(FetchClientError)

      try {
        await fetchClient.get('/stream-error', { responseType: 'stream' })
      } catch (error) {
        expect(error).toBeInstanceOf(FetchClientError)
        if (error instanceof FetchClientError) {
          expect(error.response?.data).toEqual(errorPayload)
        }
      }
    })
  })
})
