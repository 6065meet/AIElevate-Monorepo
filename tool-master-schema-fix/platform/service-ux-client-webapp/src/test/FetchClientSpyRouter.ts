import {
  FetchClientError,
  type FetchClientRequestConfig,
  type FetchClientResponse
} from '@/library-common-resources/http'

type FetchClientMethodName = 'get' | 'post' | 'put' | 'patch' | 'delete'

type SpyImplementationByMethod = {
  get: (url: string, config?: FetchClientRequestConfig) => unknown
  post: (
    url: string,
    data?: unknown,
    config?: FetchClientRequestConfig
  ) => unknown
  put: (
    url: string,
    data?: unknown,
    config?: FetchClientRequestConfig
  ) => unknown
  patch: (
    url: string,
    data?: unknown,
    config?: FetchClientRequestConfig
  ) => unknown
  delete: (
    url: string,
    data?: unknown,
    config?: FetchClientRequestConfig
  ) => unknown
}

type SpyRegistry = {
  spyFor: <TMethod extends FetchClientMethodName>(
    method: TMethod
  ) => {
    mockImplementation: (impl: SpyImplementationByMethod[TMethod]) => void
  }
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'ANY'
type UrlMatcher = string | RegExp | undefined

type ReplyValue = {
  status: number
  body?: unknown
  headers?: Record<string, string>
}

type RouteHandler = {
  method: HttpMethod
  matcher: UrlMatcher
  replyValue?: ReplyValue
}

/**
 * Fluent builder used to attach a mocked reply to a registered route.
 */
class RouteBuilder {
  constructor(
    private readonly _router: FetchClientSpyRouter,
    private readonly _handler: RouteHandler
  ) {}

  /**
   * Assigns a mocked HTTP response for the current route registration.
   */
  reply(
    status: number,
    body?: unknown,
    headers?: Record<string, string>
  ): FetchClientSpyRouter {
    this._handler.replyValue = { status, body, headers }
    return this._router
  }
}

/**
 * Fetch mock router powered by a proxified FetchClient instance.
 * Keeps mock-adapter-like ergonomics for existing tests.
 */
export class FetchClientSpyRouter {
  private readonly _handlers: RouteHandler[] = []

  /**
   * Initializes route-aware implementations on proxied FetchClient spies.
   */
  constructor(private readonly _fetchClientSpies: SpyRegistry) {
    this._bindHttpMethodSpies()
  }

  /**
   * Registers a GET route matcher.
   */
  onGet(matcher?: UrlMatcher): RouteBuilder {
    return this._on('GET', matcher)
  }

  /**
   * Registers a POST route matcher.
   */
  onPost(matcher?: UrlMatcher): RouteBuilder {
    return this._on('POST', matcher)
  }

  /**
   * Registers a PUT route matcher.
   */
  onPut(matcher?: UrlMatcher): RouteBuilder {
    return this._on('PUT', matcher)
  }

  /**
   * Registers a PATCH route matcher.
   */
  onPatch(matcher?: UrlMatcher): RouteBuilder {
    return this._on('PATCH', matcher)
  }

  /**
   * Registers a DELETE route matcher.
   */
  onDelete(matcher?: UrlMatcher): RouteBuilder {
    return this._on('DELETE', matcher)
  }

  /**
   * Registers a catch-all matcher for any HTTP method.
   */
  onAny(matcher?: UrlMatcher): RouteBuilder {
    return this._on('ANY', matcher)
  }

  /**
   * Clears all registered route handlers.
   */
  reset(): void {
    this._handlers.length = 0
  }

  /**
   * Creates and stores a new route handler.
   */
  private _on(method: HttpMethod, matcher?: UrlMatcher): RouteBuilder {
    const handler: RouteHandler = { method, matcher }
    this._handlers.push(handler)
    return new RouteBuilder(this, handler)
  }

  /**
   * Wires FetchClient method spies to resolve responses from registered handlers.
   */
  private _bindHttpMethodSpies(): void {
    this._fetchClientSpies
      .spyFor('get')
      .mockImplementation((url: string, config?: FetchClientRequestConfig) => {
        return this._resolve('GET', url, config)
      })

    this._fetchClientSpies
      .spyFor('post')
      .mockImplementation(
        (url: string, _data?: unknown, config?: FetchClientRequestConfig) => {
          return this._resolve('POST', url, config)
        }
      )

    this._fetchClientSpies
      .spyFor('put')
      .mockImplementation(
        (url: string, _data?: unknown, config?: FetchClientRequestConfig) => {
          return this._resolve('PUT', url, config)
        }
      )

    this._fetchClientSpies
      .spyFor('patch')
      .mockImplementation(
        (url: string, _data?: unknown, config?: FetchClientRequestConfig) => {
          return this._resolve('PATCH', url, config)
        }
      )

    this._fetchClientSpies
      .spyFor('delete')
      .mockImplementation(
        (url: string, _data?: unknown, config?: FetchClientRequestConfig) => {
          return this._resolve('DELETE', url, config)
        }
      )
  }

  /**
   * Resolves a mocked response for the given method and URL.
   */
  private async _resolve(
    method: HttpMethod,
    requestUrl: string,
    config?: FetchClientRequestConfig
  ): Promise<FetchClientResponse<unknown>> {
    const handler = this._getBestHandler(method, requestUrl)

    if (!handler?.replyValue) {
      throw new Error(`No mocked response for ${method} ${requestUrl}`)
    }

    const response: FetchClientResponse<unknown> = {
      data: handler.replyValue.body,
      status: handler.replyValue.status,
      statusText: this._getStatusText(handler.replyValue.status),
      headers: handler.replyValue.headers ?? {},
      config: config ?? {}
    }

    if (response.status >= 400) {
      throw this._createHttpError(response, config)
    }

    return response
  }

  /**
   * Picks the highest-priority matching handler, preferring later registrations.
   */
  private _getBestHandler(
    method: HttpMethod,
    requestUrl: string
  ): RouteHandler | undefined {
    let best:
      | { handler: RouteHandler; score: number; index: number }
      | undefined

    for (const [index, handler] of this._handlers.entries()) {
      if (!this._matches(handler, method, requestUrl)) {
        continue
      }

      const score = this._scoreHandler(handler)
      if (
        !best ||
        score > best.score ||
        (score === best.score && index > best.index)
      ) {
        best = { handler, score, index }
      }
    }

    return best?.handler
  }

  /**
   * Checks whether a handler applies to the incoming method and URL.
   */
  private _matches(
    handler: RouteHandler,
    method: HttpMethod,
    requestUrl: string
  ): boolean {
    if (handler.method !== 'ANY' && handler.method !== method) {
      return false
    }

    if (handler.matcher === undefined) {
      return true
    }

    const pathname = this._getPathname(requestUrl)

    if (handler.matcher instanceof RegExp) {
      return handler.matcher.test(requestUrl) || handler.matcher.test(pathname)
    }

    return handler.matcher === requestUrl || handler.matcher === pathname
  }

  /**
   * Computes route specificity used for handler precedence.
   */
  private _scoreHandler(handler: RouteHandler): number {
    const methodScore = handler.method === 'ANY' ? 0 : 2
    const matcherScore = handler.matcher === undefined ? 0 : 1
    return methodScore + matcherScore
  }

  /**
   * Extracts pathname from absolute/relative URLs for matcher comparisons.
   */
  private _getPathname(requestUrl: string): string {
    try {
      const parsedUrl = new URL(requestUrl, 'http://localhost')
      return parsedUrl.pathname
    } catch {
      return requestUrl
    }
  }

  /**
   * Builds a FetchClientError carrying response/config metadata.
   */
  private _createHttpError(
    response: FetchClientResponse<unknown>,
    config?: FetchClientRequestConfig
  ): FetchClientError {
    const error = new FetchClientError(
      `Request failed with status code ${response.status}`
    )
    error.isFetchClientError = true
    error.config = config
    error.response = response
    error.status = response.status
    return error
  }

  /**
   * Returns a readable status text for common HTTP status codes.
   */
  private _getStatusText(status: number): string {
    if (status === 200) return 'OK'
    if (status === 201) return 'Created'
    if (status === 204) return 'No Content'
    if (status === 400) return 'Bad Request'
    if (status === 401) return 'Unauthorized'
    if (status === 403) return 'Forbidden'
    if (status === 404) return 'Not Found'
    if (status === 422) return 'Unprocessable Entity'
    if (status === 500) return 'Internal Server Error'
    if (status === 503) return 'Service Unavailable'
    return 'Unknown Status'
  }
}
