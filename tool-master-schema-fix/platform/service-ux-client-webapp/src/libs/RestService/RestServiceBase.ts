import type { ZodSafeParseResult, ZodType, z } from 'zod'
import {
  createCaseTransformingFetchClient,
  type FetchClientInstance,
  isFetchClientError
} from '@/library-common-resources/http'
import { getSchemaName } from '@/library-common-resources/utils/logging/getSchemaName'
import { isDefined } from '@/library-common-resources/utils/predicates'
import {
  type Endpoint,
  type EndpointTokens,
  getApiUrl
} from '@/src/types/endpoints'

/**
 * Apply request/response case transformation.
 * If true it converts camelCase to snake_case and vice versa.
 */
interface HttpClientOptions {
  transformCase?: boolean
}

/**
 * Configuration for GET requests with validation
 */
interface GetRequestConfig<Req extends object, Res> {
  endpoint: Endpoint
  request?: Req
  requestSchema?: ZodType<Req>
  responseSchema: ZodType<Res>
  tokens?: EndpointTokens
  options?: HttpClientOptions
  queryParams?: URLSearchParams
}

/**
 * Configuration for POST requests with validation
 */
interface PostRequestConfig<Req extends object, Res> {
  endpoint: Endpoint
  request: Req
  requestSchema: z.ZodType<Req>
  responseSchema: z.ZodType<Res>
  tokens?: EndpointTokens
  options?: HttpClientOptions
}

/**
 * Configuration for PUT requests with validation
 */
interface PutRequestConfig<Req extends object, Res> {
  endpoint: Endpoint
  request: Req
  requestSchema: ZodType<Req>
  responseSchema?: ZodType<Res>
  tokens?: EndpointTokens
  options?: HttpClientOptions
}

/**
 * Configuration for DELETE requests with validation
 */
interface DeleteRequestConfig<Req extends object, Res> {
  endpoint: Endpoint
  request?: Req
  requestSchema?: ZodType<Req>
  responseSchema?: ZodType<Res>
  tokens?: EndpointTokens
  options?: HttpClientOptions
}

/**
 * Base class for REST service implementations
 * Provides typed HTTP methods with automatic request/response validation
 * and comprehensive error handling for API communication
 */
export default abstract class RestServiceBase {
  private readonly _fetchClient: FetchClientInstance
  private readonly _fetchClientWithCaseTransform: FetchClientInstance

  /**
   * HTTP status code to status text mapping
   * Used to normalize responses from HTTP/2 which doesn't include statusText
   */
  private static readonly STATUS_TEXTS: Record<number, string> = {
    // 2xx Success
    200: 'OK',
    201: 'Created',
    202: 'Accepted',
    204: 'No Content',
    // 3xx Redirection
    301: 'Moved Permanently',
    302: 'Found',
    304: 'Not Modified',
    // 4xx Client Errors
    400: 'Bad Request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not Found',
    405: 'Method Not Allowed',
    408: 'Request Timeout',
    409: 'Conflict',
    422: 'Unprocessable Entity',
    429: 'Too Many Requests',
    // 5xx Server Errors
    500: 'Internal Server Error',
    501: 'Not Implemented',
    502: 'Bad Gateway',
    503: 'Service Unavailable',
    504: 'Gateway Timeout'
  }

  // Constructor
  constructor(fetchClient: FetchClientInstance) {
    this._fetchClient = fetchClient
    this._fetchClientWithCaseTransform =
      createCaseTransformingFetchClient(fetchClient)
  }

  /**
   * Maps HTTP status codes to standard status text
   * Used to normalize responses from HTTP/2 which doesn't include statusText
   */
  private _getStatusTextForCode(status: number): string {
    return RestServiceBase.STATUS_TEXTS[status] || 'Unknown Status'
  }

  /**
   * Public API Methods
   */

  /**
   * Generic GET method for REST services with validation
   * Validates the request and response using provided Zod schemas
   * Throws detailed errors on validation failure
   */
  async get<Req extends object, Res>(
    config: GetRequestConfig<Req, Res>
  ): Promise<Res> {
    const {
      endpoint,
      request,
      requestSchema,
      responseSchema,
      tokens,
      options,
      queryParams
    } = config

    if (request && requestSchema) {
      const parsedRequest = requestSchema.safeParse(request)

      if (!parsedRequest.success)
        throw new Error(
          this._formatRequestParseError(
            endpoint,
            requestSchema,
            parsedRequest,
            request
          )
        )
    }

    const response = await this._getJSON(endpoint, tokens, options, queryParams)
    const parsedResponse = responseSchema.safeParse(response)

    if (!parsedResponse.success)
      throw new Error(
        this._formatResponseValidationError(
          endpoint,
          responseSchema,
          parsedResponse,
          request,
          response
        )
      )

    if (parsedResponse.data === undefined) {
      const schemaName = getSchemaName(responseSchema)
      throw new Error(
        `Parsed response data is undefined for endpoint ${endpoint} with schema ${schemaName}`
      )
    }

    return parsedResponse.data
  }

  /**
   * Generic POST method for REST services with validation
   * Validates the request and response using provided Zod schemas
   * Throws detailed errors on validation failure
   */
  async post<Req extends object, Res>(
    config: PostRequestConfig<Req, Res>
  ): Promise<Res> {
    const {
      endpoint,
      request,
      requestSchema,
      responseSchema,
      tokens,
      options
    } = config

    const parsedRequest = requestSchema.safeParse(request)

    if (!parsedRequest.success) {
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          requestSchema,
          parsedRequest,
          request
        )
      )
    }

    // Use the original request object for the API call
    const response = await this._postJSON(
      endpoint,
      parsedRequest.data,
      tokens,
      options
    )
    const parsedResponse = responseSchema.safeParse(response)

    if (!parsedResponse.success)
      throw new Error(
        this._formatResponseValidationError(
          endpoint,
          responseSchema,
          parsedResponse,
          request,
          response
        )
      )

    if (!parsedResponse.success || !isDefined(parsedResponse.data)) {
      const schemaName = getSchemaName(responseSchema)
      throw new Error(
        `Parsed response data is undefined for endpoint ${endpoint} with schema ${schemaName}`
      )
    }

    return parsedResponse.data
  }

  /**
   * Generic PUT method for REST services with validation
   * Validates the request and response using provided Zod schemas
   * Throws detailed errors on validation failure
   */
  async put<Req extends object, Res>(
    config: PutRequestConfig<Req, Res>
  ): Promise<Res> {
    const {
      endpoint,
      request,
      requestSchema,
      responseSchema,
      tokens,
      options
    } = config

    const parsedRequest = requestSchema.safeParse(request)

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          requestSchema,
          parsedRequest,
          request
        )
      )

    // Use the original request object for the API call
    const response = await this._putJSON(
      endpoint,
      parsedRequest.data,
      tokens,
      options
    )

    if (responseSchema) {
      const parsedResponse = responseSchema.safeParse(response)

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            responseSchema,
            parsedResponse,
            request,
            response
          )
        )

      if (parsedResponse.data === undefined) {
        const schemaName = getSchemaName(responseSchema)
        throw new Error(
          `Parsed response data is undefined for endpoint ${endpoint} with schema ${schemaName}`
        )
      }

      return parsedResponse.data
    }

    return response
  }

  /**
   * Generic PATCH method for REST services with validation
   * Validates the request and response using provided Zod schemas
   * Throws detailed errors on validation failure
   */
  async patch<Req extends object, Res>(
    config: PutRequestConfig<Req, Res>
  ): Promise<Res> {
    const {
      endpoint,
      request,
      requestSchema,
      responseSchema,
      tokens,
      options
    } = config

    const parsedRequest = requestSchema.safeParse(request)

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          requestSchema,
          parsedRequest,
          request
        )
      )

    // Use the original request object for the API call
    const response = await this._patchJSON(
      endpoint,
      parsedRequest.data,
      tokens,
      options
    )

    if (responseSchema) {
      const parsedResponse = responseSchema.safeParse(response)

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            responseSchema,
            parsedResponse,
            request,
            response
          )
        )

      if (parsedResponse.data === undefined) {
        const schemaName = getSchemaName(responseSchema)
        throw new Error(
          `Parsed response data is undefined for endpoint ${endpoint} with schema ${schemaName}`
        )
      }

      return parsedResponse.data
    }

    return response
  }

  /**
   * Generic DELETE method for REST services with validation
   * Validates the request and response using provided Zod schemas
   * Throws detailed errors on validation failure
   */
  async delete<Req extends object, Res>(
    config: DeleteRequestConfig<Req, Res>
  ): Promise<Res> {
    const {
      endpoint,
      request,
      requestSchema,
      responseSchema,
      tokens,
      options
    } = config

    let parsedRequest: ZodSafeParseResult<Req> | undefined

    if (request && requestSchema) {
      parsedRequest = requestSchema.safeParse(request)

      if (!parsedRequest.success)
        throw new Error(
          this._formatRequestParseError(
            endpoint,
            requestSchema,
            parsedRequest,
            request
          )
        )
    }

    // Use the original request object for the API call
    const response = await this._deleteJSON(endpoint, tokens, options)

    if (responseSchema) {
      const parsedResponse = responseSchema.safeParse(response)

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            responseSchema,
            parsedResponse,
            request,
            response
          )
        )

      if (parsedResponse.data === undefined) {
        const schemaName = getSchemaName(responseSchema)
        throw new Error(
          `Parsed response data is undefined for endpoint ${endpoint} with schema ${schemaName}`
        )
      }

      return parsedResponse.data
    }

    return response
  }

  /**
   * Protected Utility Methods
   */

  /**
   * Safely stringify any data as pretty JSON for logging and debugging
   */
  // biome-ignore lint/suspicious/noExplicitAny: This utility method intentionally accepts any type for safe JSON stringification in error logging
  protected _stringifyJSON(data: any): string {
    if (!data) return '[NULL]'

    try {
      return JSON.stringify(data, null, 2)
    } catch (e) {
      return data.toString()
    }
  }

  /**
   * Stringifies a ZodSafeParseError using sprintJSON for readable error output
   */
  protected _stringifyZodError<T>(
    parsedRequest: ZodSafeParseResult<T>
  ): string {
    return this._stringifyJSON(parsedRequest)
  }

  /**
   * Formats a request validation error message for a failed Zod schema parse
   */
  protected _formatRequestParseError<T>(
    endpoint: Endpoint,
    schema: ZodType<T>,
    parsedRequest: ZodSafeParseResult<T>,
    // biome-ignore lint/suspicious/noExplicitAny: rawRequest represents data that failed validation and could be any shape
    rawRequest: any
  ): string {
    const schemaName = getSchemaName(schema)

    return `${schemaName} validation failed for endpoint ${endpoint} \r\n parsedRequest: \r\n${this._stringifyZodError(parsedRequest)} \r\n rawRequest: \r\n ${this._stringifyJSON(rawRequest)}`
  }

  /**
   * Formats a response validation error message for a failed Zod schema parse
   */
  protected _formatResponseValidationError<T>(
    endpoint: Endpoint,
    schema: ZodType<T>,
    parsedResponse: ZodSafeParseResult<T>,
    // biome-ignore lint/suspicious/noExplicitAny: rawRequest and rawResponse represent data that failed validation and could be any shape
    rawRequest: any,
    // biome-ignore lint/suspicious/noExplicitAny: rawRequest and rawResponse represent data that failed validation and could be any shape
    rawResponse: any
  ): string {
    const schemaName = getSchemaName(schema)

    return `${schemaName} validation failed for endpoint ${endpoint} \r\n parsedResponse: \r\n${this._stringifyZodError(parsedResponse)} \r\n rawRequest: \r\n ${this._stringifyJSON(rawRequest)} \r\n rawResponse: \r\n ${this._stringifyJSON(rawResponse)}`
  }

  /**
   * Parses and validates params/request objects for custom blob and archive endpoints.
   */
  protected _parseEndpointInput<T extends object>(
    endpoint: Endpoint,
    inputType: 'params' | 'request',
    schema: z.ZodType<T>,
    value: unknown
  ): T {
    const parsedResult = schema.safeParse(value)

    if (!parsedResult.success) {
      throw new Error(
        `${inputType} validation failed: ${this._formatRequestParseError(
          endpoint,
          schema,
          parsedResult,
          value
        )}`
      )
    }

    return parsedResult.data
  }

  /**
   * Extracts a filename from a Content-Disposition header when one is present.
   */
  protected _extractFilenameFromContentDisposition(
    contentDisposition: string | undefined
  ): string | null {
    if (!contentDisposition) {
      return null
    }

    const utf8FilenameMatch = /filename\*=UTF-8''([^;]+)/i.exec(
      contentDisposition
    )

    if (utf8FilenameMatch?.[1]) {
      try {
        return decodeURIComponent(utf8FilenameMatch[1].trim())
      } catch {
        return utf8FilenameMatch[1].trim()
      }
    }

    const filenameMatch = /filename="?([^";]+)"?/i.exec(contentDisposition)

    return filenameMatch?.[1]?.trim() ?? null
  }

  /**
   * Performs HTTP GET requests with authentication and error handling
   */
  protected async _getJSON(
    endpoint: Endpoint,
    urlTokens?: EndpointTokens,
    options?: HttpClientOptions,
    queryParams?: URLSearchParams
  ) {
    let url = getApiUrl(endpoint, urlTokens)
    if (queryParams) {
      url = `${url}?${queryParams.toString()}`
    }

    try {
      const result = await this._getHttpClient(options).get(url, {
        withCredentials: true
      })
      return result.data
    } catch (error) {
      this._normalizeErrorStatusText(error)
      throw error
    }
  }

  /**
   * Performs HTTP GET requests with snake_case transformation
   * Convenience method that enables case transformation
   */
  protected async _getJSONTransformCase(
    endpoint: Endpoint,
    urlTokens?: EndpointTokens
  ) {
    return await this._getJSON(endpoint, urlTokens, { transformCase: true })
  }

  /**
   * Performs HTTP PUT requests with data serialization
   */
  protected async _putJSON(
    endpoint: Endpoint,
    data: object,
    urlTokens?: EndpointTokens,
    options?: HttpClientOptions
  ) {
    const url = getApiUrl(endpoint, urlTokens)

    try {
      const result = await this._getHttpClient(options).put(url, data, {
        withCredentials: true
      })
      return result.data
    } catch (error) {
      this._normalizeErrorStatusText(error)
      throw error
    }
  }

  /**
   * Performs HTTP PUT requests with snake_case transformation
   * Convenience method that enables case transformation
   */
  protected async _putJSONTransformCase(
    endpoint: Endpoint,
    data: object,
    urlTokens?: EndpointTokens
  ) {
    return await this._putJSON(endpoint, data, urlTokens, {
      transformCase: true
    })
  }

  /**
   * Performs HTTP PATCH requests with data serialization
   */
  protected async _patchJSON(
    endpoint: Endpoint,
    data: object,
    urlTokens?: EndpointTokens,
    options?: HttpClientOptions
  ) {
    const url = getApiUrl(endpoint, urlTokens)

    try {
      const result = await this._getHttpClient(options).patch(url, data, {
        withCredentials: true
      })
      return result.data
    } catch (error) {
      this._normalizeErrorStatusText(error)
      throw error
    }
  }

  /**
   * Performs HTTP PATCH requests with snake_case transformation
   * Convenience method that enables case transformation
   */
  protected async _patchJSONTransformCase(
    endpoint: Endpoint,
    data: object,
    urlTokens?: EndpointTokens
  ) {
    return await this._patchJSON(endpoint, data, urlTokens, {
      transformCase: true
    })
  }

  /**
   * Performs HTTP POST requests with data serialization
   */
  protected async _postJSON<TData>(
    endpoint: Endpoint,
    data: TData,
    urlTokens?: EndpointTokens,
    options?: HttpClientOptions
  ) {
    const url = getApiUrl(endpoint, urlTokens)

    try {
      const result = await this._getHttpClient(options).post(url, data, {
        withCredentials: true
      })
      return result.data
    } catch (error) {
      this._normalizeErrorStatusText(error)
      throw error
    }
  }

  /**
   * Performs HTTP POST requests with snake_case transformation
   * Convenience method that enables case transformation
   */
  protected async _postJSONTransformCase(
    endpoint: Endpoint,
    data: object,
    urlTokens?: EndpointTokens
  ) {
    return await this._postJSON(endpoint, data, urlTokens, {
      transformCase: true
    })
  }

  /**
   * Performs HTTP DELETE requests with authentication and error handling
   */
  protected async _deleteJSON(
    endpoint: Endpoint,
    urlTokens?: EndpointTokens,
    options?: HttpClientOptions
  ) {
    const url = getApiUrl(endpoint, urlTokens)

    try {
      const result = await this._getHttpClient(options).delete(url, undefined, {
        withCredentials: true
      })

      return result.data
    } catch (error) {
      this._normalizeErrorStatusText(error)

      if (isFetchClientError(error) && error.response?.status === 401) {
        // FIXME: Re-enable when userStore is available
        // await userStore.logout()
        console.error('Unauthorized access', error.response?.data)
      } else {
        throw error
      }
    }
  }

  /**
   * Performs HTTP DELETE requests with snake_case transformation
   * Convenience method that enables case transformation
   */
  protected async _deleteJSONTransformCase(
    endpoint: Endpoint,
    urlTokens?: EndpointTokens
  ) {
    return await this._deleteJSON(endpoint, urlTokens, { transformCase: true })
  }

  /**
   * Private Implementation
   */

  /**
   * Returns the appropriate HTTP client based on options
   */
  protected _getHttpClient(options?: HttpClientOptions): FetchClientInstance {
    return options?.transformCase
      ? this._fetchClientWithCaseTransform
      : this._fetchClient
  }

  private _normalizeErrorStatusText(error: unknown): void {
    if (!isFetchClientError(error) || !error.response) {
      return
    }

    if (error.response.statusText && error.response.statusText.trim() !== '') {
      return
    }

    if (error.response.status) {
      error.response.statusText = this._getStatusTextForCode(
        error.response.status
      )
    }
  }
}
