/**
 * Response interceptor function type
 * Can modify response, throw custom errors, or return response unchanged
 */
export type ResponseInterceptor = <T = any>(
  response: FetchClientResponse<T>,
  config: FetchClientRequestConfig
) => FetchClientResponse<T> | Promise<FetchClientResponse<T>> | never

/**
 * Main interface defining FetchClient HTTP methods
 */
export interface FetchClientInstance {
  /** Perform HTTP GET request */
  get<T = any>(
    url: string,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>>
  /** Perform HTTP POST request with data */
  post<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>>
  /** Perform HTTP PUT request with data */
  put<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>>
  /** Perform HTTP DELETE request */
  delete<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>>
  /** Perform HTTP PATCH request with data */
  patch<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>>

  /** Register a response interceptor */
  registerInterceptor(interceptor: ResponseInterceptor): this
}

/**
 * Configuration options for FetchClient requests
 */
export interface FetchClientRequestConfig {
  /** HTTP headers to include with the request */
  headers?: Record<string, string>
  /** Expected response data type for parsing */
  responseType?: 'json' | 'text' | 'arraybuffer' | 'blob' | 'stream'
  /** Request timeout in milliseconds */
  timeout?: number
  /** Include credentials/cookies in requests */
  withCredentials?: boolean
}

/**
 * Response object returned by FetchClient methods
 */
export interface FetchClientResponse<T = any> {
  /** Parsed response data */
  data: T
  /** HTTP status code */
  status: number
  /** HTTP status text */
  statusText: string
  /** Response headers as key-value pairs */
  headers: Record<string, string>
  /** Original request configuration */
  config: FetchClientRequestConfig
}
