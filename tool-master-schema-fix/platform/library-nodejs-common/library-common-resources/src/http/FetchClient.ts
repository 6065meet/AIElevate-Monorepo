import { FetchClientError } from './FetchClientError'
import type {
  FetchClientInstance,
  FetchClientRequestConfig,
  FetchClientResponse,
  ResponseInterceptor
} from './types'

/**
 * Creates a standardized FetchClient error object with response metadata.
 */
function createError(
  message: string,
  config?: FetchClientRequestConfig,
  response?: FetchClientResponse
): FetchClientError {
  const error = new FetchClientError(message)
  error.isFetchClientError = true
  error.config = config
  error.response = response
  error.status = response?.status
  return error
}

/**
 * FetchClient implementation providing HTTP methods on top of native fetch.
 */
export class FetchClient implements FetchClientInstance {
  private _interceptors = new Map<string, ResponseInterceptor>()
  private _interceptorIdCounter = 0

  /**
   * Public API Methods
   */

  /**
   * Perform HTTP GET request
   */
  async get<T = any>(
    url: string,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>> {
    return this._request<T>(url, 'GET', undefined, config)
  }

  /**
   * Perform HTTP POST request with data
   */
  async post<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>> {
    return this._request<T>(url, 'POST', data, config)
  }

  /**
   * Perform HTTP PUT request with data
   */
  async put<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>> {
    return this._request<T>(url, 'PUT', data, config)
  }

  /**
   * Perform HTTP DELETE request
   */
  async delete<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>> {
    return this._request<T>(url, 'DELETE', data, config)
  }

  /**
   * Perform HTTP PATCH request with data
   */
  async patch<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>> {
    return this._request<T>(url, 'PATCH', data, config)
  }

  /**
   * Register a response interceptor
   */
  registerInterceptor(interceptor: ResponseInterceptor): this {
    const id = `interceptor_${++this._interceptorIdCounter}`
    this._interceptors.set(id, interceptor)
    return this
  }

  /**
   * Private Implementation
   */

  /**
   * Core request implementation handling all HTTP methods
   * Manages request setup, response parsing, and error handling
   */
  private async _request<T = any>(
    url: string,
    method: string,
    data?: any,
    config: FetchClientRequestConfig = {}
  ): Promise<FetchClientResponse<T>> {
    const {
      headers = {},
      responseType = 'json',
      timeout,
      withCredentials
    } = config

    // Setup request headers
    const requestHeaders = new Headers(headers)

    // Setup request options with headers
    const requestOptions: RequestInit = {
      method,
      headers: requestHeaders
    }

    if (withCredentials) {
      requestOptions.credentials = 'include'
    }

    // Add request body for methods that support it
    if (
      data !== undefined &&
      data !== null &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
    ) {
      if (
        typeof data === 'object' &&
        !(data instanceof FormData) &&
        !(data instanceof Blob)
      ) {
        requestOptions.body = JSON.stringify(data)

        if (!headers['Content-Type'] && !headers['content-type']) {
          requestHeaders.set('Content-Type', 'application/json')
        }
      } else {
        requestOptions.body = data
      }
    }

    // Configure timeout if specified
    if (timeout && timeout > 0) {
      const controller = new AbortController()
      requestOptions.signal = controller.signal
      setTimeout(() => controller.abort(), timeout)
    }

    let isInterceptorError = false

    try {
      const response = await fetch(url, requestOptions)

      // Parse response data based on expected type
      let responseData: any
      const shouldParseErrorPayload = response.status >= 400

      switch (responseType) {
        case 'json':
          try {
            responseData = await response.json()
          } catch {
            responseData = null
          }
          break

        case 'text':
          responseData = await response.text()
          break

        case 'blob':
          responseData = await response.blob()
          break

        case 'arraybuffer':
          responseData = await response.arrayBuffer()
          break

        case 'stream':
          if (shouldParseErrorPayload) {
            const contentType = response.headers.get('content-type') || ''

            if (/application\/json/i.test(contentType)) {
              try {
                responseData = await response.json()
                break
              } catch {
                // Fall through to text parsing when JSON parsing fails.
              }
            }

            try {
              responseData = await response.text()
            } catch {
              responseData = null
            }

            break
          }

          responseData = response.body
          break

        default:
          responseData = await response.json()
      }

      // Convert Headers object to plain object
      const responseHeaders: Record<string, string> = {}

      response.headers.forEach((value, key) => {
        responseHeaders[key] = value
      })

      const fetchResponse: FetchClientResponse<T> = {
        data: responseData,
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders,
        config
      }

      // Run response interceptors before error checking
      let processedResponse = fetchResponse
      for (const interceptor of this._interceptors.values()) {
        try {
          processedResponse = await interceptor(processedResponse, config)
        } catch (err) {
          isInterceptorError = true
          throw err
        }
      }

      // Treat non-2xx/3xx responses as errors for consistent service behavior.
      if (processedResponse.status >= 400) {
        throw createError(
          `Request failed with status code ${processedResponse.status}`,
          config,
          processedResponse
        )
      }

      return processedResponse
    } catch (error) {
      // If it's an error from an interceptor, re-throw it directly for custom handling
      if (isInterceptorError) {
        throw error
      }

      // Handle timeout errors
      if (error instanceof Error && error.name === 'AbortError') {
        throw createError(`timeout of ${timeout}ms exceeded`, config)
      }

      // Re-throw already normalized client errors.
      if (error instanceof FetchClientError && error.isFetchClientError) {
        throw error
      }

      // Normalize unknown failures to FetchClientError.
      throw createError(
        error instanceof Error ? error.message : 'Network Error',
        config
      )
    }
  }
}
