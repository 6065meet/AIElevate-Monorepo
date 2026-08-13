import {
  convertKeysToCamel,
  convertKeysToSnake
} from '../utils/transformers/convertKeys'
import { isFetchClientError } from './isFetchClientError'
import type {
  FetchClientInstance,
  FetchClientRequestConfig,
  FetchClientResponse,
  ResponseInterceptor
} from './types'

/**
 * Returns true when a payload should be key-transformed before transport.
 */
function shouldTransformPayload(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') {
    return false
  }

  if (
    payload instanceof FormData ||
    payload instanceof Blob ||
    payload instanceof ArrayBuffer
  ) {
    return false
  }

  return true
}

/**
 * Converts object response payload keys to camelCase while preserving metadata.
 */
function withCamelResponse<T>(
  response: FetchClientResponse<T>
): FetchClientResponse<T> {
  if (!shouldTransformPayload(response.data)) {
    return response
  }

  return {
    ...response,
    data: convertKeysToCamel(response.data) as T
  }
}

/**
 * Converts FetchClientError response payload keys to camelCase when available.
 */
function withCamelErrorResponse(error: unknown): never {
  if (
    isFetchClientError(error) &&
    error.response &&
    shouldTransformPayload(error.response.data)
  ) {
    error.response = {
      ...error.response,
      data: convertKeysToCamel(error.response.data)
    }
  }

  throw error
}

/**
 * Wraps an existing client and applies snake_case request and camelCase response transforms.
 */
export class CaseTransformingFetchClient implements FetchClientInstance {
  constructor(private readonly _client: FetchClientInstance) {}

  async get<T = any>(
    url: string,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>> {
    return this._requestWithCaseTransform(() =>
      this._client.get<T>(url, config)
    )
  }

  async post<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>> {
    const requestData = shouldTransformPayload(data)
      ? convertKeysToSnake(data)
      : data

    return this._requestWithCaseTransform(() =>
      this._client.post<T>(url, requestData, config)
    )
  }

  async put<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>> {
    const requestData = shouldTransformPayload(data)
      ? convertKeysToSnake(data)
      : data

    return this._requestWithCaseTransform(() =>
      this._client.put<T>(url, requestData, config)
    )
  }

  async patch<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>> {
    const requestData = shouldTransformPayload(data)
      ? convertKeysToSnake(data)
      : data

    return this._requestWithCaseTransform(() =>
      this._client.patch<T>(url, requestData, config)
    )
  }

  async delete<T = any>(
    url: string,
    data?: any,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<T>> {
    const requestData = shouldTransformPayload(data)
      ? convertKeysToSnake(data)
      : data

    return this._requestWithCaseTransform(() =>
      this._client.delete<T>(url, requestData, config)
    )
  }

  registerInterceptor(interceptor: ResponseInterceptor): this {
    this._client.registerInterceptor(interceptor)
    return this
  }

  /**
   * PRIVATE
   */

  /**
   * Applies camelCase conversion for both successful and error responses.
   */
  private async _requestWithCaseTransform<T>(
    request: () => Promise<FetchClientResponse<T>>
  ): Promise<FetchClientResponse<T>> {
    try {
      const response = await request()
      return withCamelResponse(response)
    } catch (error) {
      return withCamelErrorResponse(error)
    }
  }
}

/**
 * Factory helper for constructing a case-transforming FetchClient wrapper.
 */
export function createCaseTransformingFetchClient(
  client: FetchClientInstance
): FetchClientInstance {
  return new CaseTransformingFetchClient(client)
}
