import axios, {
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig
} from 'axios'
import client from 'prom-client'
import { CommonMetrics } from '../index'

// Mock the collectDefaultMetrics function to avoid collecting system metrics in tests
jest.mock('prom-client', () => {
  const actual = jest.requireActual('prom-client')
  return {
    ...actual,
    collectDefaultMetrics: jest.fn()
  }
})

describe('Axios Interceptors', () => {
  let commonMetrics: CommonMetrics
  let mockRegistry: client.Registry
  let axiosInstance: AxiosInstance

  beforeEach(() => {
    mockRegistry = new client.Registry()
    commonMetrics = new CommonMetrics(mockRegistry)

    // Use a real axios instance instead of heavy mocking
    axiosInstance = axios.create()
  })

  afterEach(() => {
    mockRegistry.clear()
    jest.clearAllMocks()
  })

  describe('trackAxiosRequest', () => {
    it('should add response interceptor to axios instance', () => {
      // Spy on the interceptor use method to verify it was called
      const useSpy = jest.spyOn(axiosInstance.interceptors.response, 'use')

      commonMetrics.trackAxiosRequest(axiosInstance)

      expect(useSpy).toHaveBeenCalledTimes(1)
      expect(useSpy).toHaveBeenCalledWith(
        expect.any(Function), // fulfilled handler
        expect.any(Function) // rejected handler
      )
    })

    it('should track response metrics for successful requests', () => {
      // Spy on the counter to verify metrics are tracked
      const counterSpy = jest.spyOn(
        commonMetrics['metrics'].http.client.request.counter,
        'labels'
      )
      const incSpy = jest.fn()
      counterSpy.mockReturnValue({ inc: incSpy } as any)

      // Spy on the interceptor to capture the handlers
      let capturedFulfilledHandler: any
      const useSpy = jest.spyOn(axiosInstance.interceptors.response, 'use')
      useSpy.mockImplementation((fulfilled, rejected) => {
        capturedFulfilledHandler = fulfilled
        return 0 // mock interceptor id
      })

      commonMetrics.trackAxiosRequest(axiosInstance)

      // Simulate a successful response using the captured handler
      if (capturedFulfilledHandler) {
        const mockResponse: AxiosResponse = {
          status: 200,
          request: {
            method: 'GET',
            path: '/api/test'
          }
        } as AxiosResponse

        capturedFulfilledHandler(mockResponse)

        expect(counterSpy).toHaveBeenCalledWith({
          method: 'GET',
          endpoint: '/api/test',
          status_code: '200'
        })
        expect(incSpy).toHaveBeenCalled()
      }
    })

    it('should track error responses and handle promise rejection properly', async () => {
      const counterSpy = jest.spyOn(
        commonMetrics['metrics'].http.client.request.counter,
        'labels'
      )
      const incSpy = jest.fn()
      counterSpy.mockReturnValue({ inc: incSpy } as any)

      // Spy on the interceptor to capture the handlers
      let capturedRejectedHandler: any
      const useSpy = jest.spyOn(axiosInstance.interceptors.response, 'use')
      useSpy.mockImplementation((fulfilled, rejected) => {
        capturedRejectedHandler = rejected
        return 0 // mock interceptor id
      })

      commonMetrics.trackAxiosRequest(axiosInstance)

      if (capturedRejectedHandler) {
        const error = {
          isAxiosError: true,
          request: {
            method: 'POST',
            path: '/api/error'
          },
          response: {
            status: 400
          },
          name: 'AxiosError'
        }

        // The error handler should reject with the error
        await expect(capturedRejectedHandler(error)).rejects.toBe(error)

        expect(counterSpy).toHaveBeenCalledWith({
          method: 'POST',
          endpoint: '/api/error',
          status_code: '400',
          error: 'AxiosError'
        })
        expect(incSpy).toHaveBeenCalled()
      }
    })

    it('should handle errors with missing properties', async () => {
      const counterSpy = jest.spyOn(
        commonMetrics['metrics'].http.client.request.counter,
        'labels'
      )
      const incSpy = jest.fn()
      counterSpy.mockReturnValue({ inc: incSpy } as any)

      // Spy on the interceptor to capture the handlers
      let capturedRejectedHandler: any
      const useSpy = jest.spyOn(axiosInstance.interceptors.response, 'use')
      useSpy.mockImplementation((fulfilled, rejected) => {
        capturedRejectedHandler = rejected
        return 0 // mock interceptor id
      })

      commonMetrics.trackAxiosRequest(axiosInstance)

      if (capturedRejectedHandler) {
        const error = new Error('Test error')

        await expect(capturedRejectedHandler(error)).rejects.toBe(error)

        expect(counterSpy).toHaveBeenCalledWith({
          method: 'unknown',
          endpoint: 'unknown',
          status_code: 'unknown',
          error: 'Error'
        })
        expect(incSpy).toHaveBeenCalled()
      }
    })

    it('should work with different HTTP methods', () => {
      const methods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']
      const counterSpy = jest.spyOn(
        commonMetrics['metrics'].http.client.request.counter,
        'labels'
      )
      const incSpy = jest.fn()
      counterSpy.mockReturnValue({ inc: incSpy } as any)

      // Spy on the interceptor to capture the handlers
      let capturedFulfilledHandler: any
      const useSpy = jest.spyOn(axiosInstance.interceptors.response, 'use')
      useSpy.mockImplementation((fulfilled, rejected) => {
        capturedFulfilledHandler = fulfilled
        return 0 // mock interceptor id
      })

      commonMetrics.trackAxiosRequest(axiosInstance)

      methods.forEach(method => {
        if (capturedFulfilledHandler) {
          const mockResponse: AxiosResponse = {
            status: 200,
            data: {},
            statusText: '',
            headers: {},
            config: {} as any,
            request: {
              method: method.toLowerCase(),
              path: `/api/${method.toLowerCase()}`
            }
          } satisfies AxiosResponse

          capturedFulfilledHandler(mockResponse)

          expect(counterSpy).toHaveBeenCalledWith({
            method: method.toLowerCase(),
            endpoint: `/api/${method.toLowerCase()}`,
            status_code: '200'
          })
        }
      })

      expect(incSpy).toHaveBeenCalledTimes(methods.length)
    })
  })

  describe('trackAxiosValidation', () => {
    it('should set request and response error counters on axios validator', () => {
      const mockAxiosValidator = {
        reqErrorCounter: undefined,
        resErrorCounter: undefined
      } as any

      commonMetrics.trackAxiosValidation(mockAxiosValidator)

      expect(mockAxiosValidator.reqErrorCounter).toBe(
        commonMetrics['metrics'].http.client.validation.request
      )
      expect(mockAxiosValidator.resErrorCounter).toBe(
        commonMetrics['metrics'].http.client.validation.response
      )
    })

    it('should work with undefined error counters without throwing', () => {
      const mockAxiosValidator = {
        reqErrorCounter: undefined,
        resErrorCounter: undefined
      } as any

      expect(() => {
        commonMetrics.trackAxiosValidation(mockAxiosValidator)
      }).not.toThrow()

      expect(mockAxiosValidator.reqErrorCounter).toBeDefined()
      expect(mockAxiosValidator.resErrorCounter).toBeDefined()
    })
  })

  describe('Integration tests', () => {
    it('should work with real axios instance without throwing', () => {
      const realAxiosInstance = axios.create()
      const useSpy = jest.spyOn(realAxiosInstance.interceptors.response, 'use')

      expect(() => {
        commonMetrics.trackAxiosRequest(realAxiosInstance)
      }).not.toThrow()

      // Should have called the response interceptor use method
      expect(useSpy).toHaveBeenCalledTimes(1)
    })
  })
})
