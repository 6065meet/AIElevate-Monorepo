import type {
  FetchClientInstance,
  FetchClientRequestConfig,
  FetchClientResponse,
  ResponseInterceptor
} from './types'

/**
 * MockedFetchClient - A test implementation of FetchClientInstance for unit testing.
 * Allows mocking HTTP responses and errors to test different scenarios without making real network calls.
 */
export class MockedFetchClient implements FetchClientInstance {
  /** Map storing mocked responses keyed by "METHOD:URL" */
  private responses: Map<string, any> = new Map()
  /** Map storing mocked errors keyed by "METHOD:URL" */
  private errors: Map<string, Error> = new Map()

  /**
   * Set up a mock response for a specific HTTP method and URL combination.
   * When the mocked client makes a request matching this method and URL,
   * it will return the provided response instead of making a real network call.
   *
   * @template T - The expected response data type
   * @param method - The HTTP method (GET, POST, PUT, DELETE, etc.)
   * @param url - The request URL to mock
   * @param response - The mock response to return
   *
   * @example
   * ```typescript
   * mockClient.mockResponse('GET', '/api/users', {
   *   data: [{ id: 1, name: 'John' }],
   *   status: 200,
   *   statusText: 'OK',
   *   headers: { 'content-type': 'application/json' },
   *   config: {}
   * })
   * ```
   */
  mockResponse<T = any>(
    method: string,
    url: string,
    response: FetchClientResponse<T>
  ): void {
    const key = `${method.toUpperCase()}:${url}`
    this.responses.set(key, response)
  }

  /**
   * Set up a mock error for a specific HTTP method and URL combination.
   * When the mocked client makes a request matching this method and URL,
   * it will throw the provided error instead of making a real network call.
   *
   * @param method - The HTTP method (GET, POST, PUT, DELETE, etc.)
   * @param url - The request URL to mock
   * @param error - The error to throw when this request is made
   *
   * @example
   * ```typescript
   * mockClient.mockError('POST', '/api/users', new Error('Network timeout'))
   * ```
   */
  mockError(method: string, url: string, error: Error): void {
    const key = `${method.toUpperCase()}:${url}`
    this.errors.set(key, error)
  }

  /**
   * Clear all mocked responses and errors.
   * This resets the mock client to its initial state, removing all previously
   * configured mock responses and errors. Useful for test cleanup.
   *
   * @example
   * ```typescript
   * beforeEach(() => {
   *   mockClient.mockClear()
   * })
   * ```
   */
  mockClear(): void {
    this.responses.clear()
    this.errors.clear()
  }

  /**
   * Perform a mocked HTTP GET request.
   * Returns a mocked response if one has been configured for this URL,
   * throws a mocked error if one has been configured, or returns a default
   * successful response.
   *
   * @template T - The expected response data type
   * @param url - The URL to make the GET request to
   * @param config - Optional request configuration (headers, responseType, etc.)
   * @returns Promise resolving to a FetchClientResponse
   */
  async get<T = any>(
    url: string,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>> {
    return this._mockRequest<T>('GET', url, undefined, config)
  }

  /**
   * Perform a mocked HTTP POST request.
   * Returns a mocked response if one has been configured for this URL,
   * throws a mocked error if one has been configured, or returns a default
   * successful response.
   *
   * @template T - The expected response data type
   * @param url - The URL to make the POST request to
   * @param data - The data to send in the request body
   * @param config - Optional request configuration (headers, responseType, etc.)
   * @returns Promise resolving to a FetchClientResponse
   */
  async post<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>> {
    return this._mockRequest<T>('POST', url, data, config)
  }

  /**
   * Perform a mocked HTTP PUT request.
   * Returns a mocked response if one has been configured for this URL,
   * throws a mocked error if one has been configured, or returns a default
   * successful response.
   *
   * @template T - The expected response data type
   * @param url - The URL to make the PUT request to
   * @param data - The data to send in the request body
   * @param config - Optional request configuration (headers, responseType, etc.)
   * @returns Promise resolving to a FetchClientResponse
   */
  async put<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>> {
    return this._mockRequest<T>('PUT', url, data, config)
  }

  /**
   * Perform a mocked HTTP DELETE request.
   * Returns a mocked response if one has been configured for this URL,
   * throws a mocked error if one has been configured, or returns a default
   * successful response.
   *
   * @template T - The expected response data type
   * @param url - The URL to make the DELETE request to
   * @param data - Optional data to send in the request body
   * @param config - Optional request configuration (headers, responseType, etc.)
   * @returns Promise resolving to a FetchClientResponse
   */
  async delete<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>> {
    return this._mockRequest<T>('DELETE', url, data, config)
  }

  async patch<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>> {
    return this._mockRequest<T>('PATCH', url, data, config)
  }

  registerInterceptor(_interceptor: ResponseInterceptor): this {
    throw new Error('Method not implemented.')
  }

  /**
   * Private
   */

  /**
   * Internal method that handles the mock request logic.
   * This method:
   * 1. Creates a unique key from the HTTP method and URL
   * 2. Checks if there's a mocked error for this key and throws it if found
   * 3. Checks if there's a mocked response for this key and returns it if found
   * 4. Returns a default successful response if no mock is configured
   *
   * @template T - The expected response data type
   * @param method - The HTTP method (GET, POST, PUT, DELETE)
   * @param url - The request URL
   * @param data - The request body data (for POST/PUT requests)
   * @param config - The request configuration
   * @returns Promise resolving to a FetchClientResponse or throwing an error
   * @private
   */
  private async _mockRequest<T = any>(
    method: string,
    url: string,
    _data?: any,
    config: FetchClientRequestConfig = {}
  ): Promise<FetchClientResponse<T>> {
    const key = `${method.toUpperCase()}:${url}`

    // Check if there's a mocked error
    if (this.errors.has(key)) {
      throw this.errors.get(key)
    }

    // Check if there's a mocked response
    if (this.responses.has(key)) {
      return this.responses.get(key)
    }

    // Default successful response if no mock is set
    return {
      data: {} as T,
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    }
  }
}
