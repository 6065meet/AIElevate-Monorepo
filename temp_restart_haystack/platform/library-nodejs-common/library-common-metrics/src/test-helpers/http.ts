import { EventEmitter } from 'node:events'
import type { Request, Response } from 'express'

/**
 * Lightweight response mock for middleware unit tests.
 */
export class MockResponse
  extends EventEmitter
  implements Pick<Response, 'statusCode'>
{
  public statusCode = 200
  public headers: Record<string, string> = {}
  public body = ''

  /**
   * Stores response headers set by middleware.
   */
  set(field: string, value?: string | readonly string[]): this {
    if (typeof value === 'string') {
      this.headers[field] = value
    } else if (Array.isArray(value)) {
      this.headers[field] = value.join(', ')
    }
    return this
  }

  /**
   * Captures payloads written to the response body.
   */
  end(chunk?: any, _encoding?: any, _cb?: any): this {
    if (typeof chunk === 'string') {
      this.body = chunk
    }
    return this
  }
}

/**
 * Creates a MockResponse pre-cast as Express Response, so tests can pass it
 * to middleware without double-casting at every call site.
 */
export function createMockResponse(): MockResponse & Response {
  return new MockResponse() as unknown as MockResponse & Response
}

/**
 * Creates a minimal Express request mock with overridable fields.
 */
export function createRequest(
  options: Partial<Pick<Request, 'method' | 'path' | 'originalUrl' | 'url'>>
): Request {
  return {
    method: 'GET',
    path: '/',
    originalUrl: '/',
    url: '/',
    ...options
  } as Request
}
