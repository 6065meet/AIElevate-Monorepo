import type { Request } from 'express'

const DEFAULT_REQUEST_ID = 'process-warning'
const MAX_LISTENERS_WARNING_NAME = 'MaxListenersExceededWarning'
const MAX_LOGGED_EVENT_NAMES = 10
const MAX_LOGGED_LISTENER_NAMES = 10

type WarningLogger = {
  warn: (payload: Record<string, unknown>) => void
  error: (payload: Record<string, unknown>) => void
}

type WarningEmitter = {
  constructor?: {
    name?: string
  }
  eventNames?: () => Array<string | symbol>
  getHeader?: (name: string) => number | string | string[] | undefined
  listenerCount?: (eventName: string | symbol) => number
  rawListeners?: (eventName: string | symbol) => unknown[]
  req?: RequestLike
  statusCode?: number
}

type NamedListener = {
  (...args: unknown[]): unknown
  listener?: NamedListener
  name: string
}

type RequestLike = Pick<
  Request,
  'baseUrl' | 'headers' | 'method' | 'originalUrl' | 'path'
> & {
  id?: unknown
  route?: {
    methods?: Record<string, boolean>
    path?: unknown
  }
  socket?: {
    remoteAddress?: string | null
  }
  user?: {
    user?: {
      email?: string
    }
  }
}

let registeredWarningHandler: ((warning: Error) => void) | null = null

/**
 * Register structured warning logging for the current process.
 */
export function registerProcessWarningLogging(logger: WarningLogger): void {
  if (registeredWarningHandler) {
    return
  }

  registeredWarningHandler = warning => {
    logProcessWarning(logger, warning)
  }

  process.on('warning', registeredWarningHandler)
}

/**
 * Log an enriched process warning payload.
 */
export function logProcessWarning(logger: WarningLogger, warning: Error): void {
  const emitter = _getWarningEmitter(warning)
  const warningCount = _getWarningCount(warning)
  const warningType = _getWarningType(warning)
  const requestContext = _getRequestContext(emitter)
  const responseContext = _getResponseContext(emitter)

  const payload = {
    message:
      warning.name === MAX_LISTENERS_WARNING_NAME
        ? 'MaxListenersExceededWarning captured'
        : 'Process warning captured',
    requestId: requestContext.requestId ?? DEFAULT_REQUEST_ID,
    userId: requestContext.userId,
    metadata: {
      warning: {
        count: warningCount,
        listenerNames: _getListenerNames(emitter, warningType),
        message: warning.message,
        name: warning.name,
        stack: warning.stack,
        type: _stringifyEventName(warningType)
      },
      emitter: {
        closeListenerCount: _getListenerCount(emitter, 'close'),
        eventNames: _getEventNames(emitter),
        finishListenerCount: _getListenerCount(emitter, 'finish'),
        statusCode: _getStatusCode(emitter),
        type: _getEmitterType(emitter)
      },
      request: requestContext,
      response: responseContext
    }
  }

  if (warning.name === MAX_LISTENERS_WARNING_NAME) {
    logger.error(payload)
    return
  }

  logger.warn(payload)
}

/**
 * Reset warning logging state for testing.
 */
export function resetProcessWarningLoggingForTesting(): void {
  if (!registeredWarningHandler) {
    return
  }

  process.off('warning', registeredWarningHandler)
  registeredWarningHandler = null
}

/**
 * Private Implementation
 */

function _getWarningCount(warning: Error): number | undefined {
  if (!('count' in warning) || typeof warning.count !== 'number') {
    return undefined
  }

  return warning.count
}

function _getWarningEmitter(warning: Error): WarningEmitter | undefined {
  if (!('emitter' in warning) || !_isWarningEmitter(warning.emitter)) {
    return undefined
  }

  return warning.emitter
}

function _getWarningType(warning: Error): string | symbol | undefined {
  if (!('type' in warning)) {
    return undefined
  }

  if (typeof warning.type === 'string' || typeof warning.type === 'symbol') {
    return warning.type
  }

  return undefined
}

function _getRequestContext(emitter?: WarningEmitter): {
  baseUrl?: string
  ifNoneMatch?: string
  method?: string
  originalUrl?: string
  path?: string
  remoteAddress?: string
  referer?: string
  requestId?: string
  routeMethods?: string[]
  routePath?: string
  userAgent?: string
  userId?: string
} {
  const request = emitter?.req

  if (!request) {
    return {}
  }

  const routeMethods = Object.entries(request.route?.methods ?? {})
    .filter(([, enabled]) => enabled)
    .map(([method]) => method)

  return {
    baseUrl: request.baseUrl,
    ifNoneMatch: _normalizeHeaderValue(request.headers['if-none-match']),
    method: request.method,
    originalUrl: request.originalUrl,
    path: request.path,
    remoteAddress: request.socket?.remoteAddress ?? undefined,
    referer: _normalizeHeaderValue(request.headers.referer),
    requestId:
      _normalizeHeaderValue(emitter?.getHeader?.('X-Request-Id')) ??
      _normalizeHeaderValue(request.headers['x-request-id']) ??
      _normalizeUnknownString(request.id),
    routeMethods: routeMethods.length > 0 ? routeMethods : undefined,
    routePath: _normalizeUnknownString(request.route?.path),
    userAgent: _normalizeHeaderValue(request.headers['user-agent']),
    userId: request.user?.user?.email
  }
}

function _getResponseContext(emitter?: WarningEmitter): {
  contentLength?: string
  contentType?: string
  etag?: string
  hasSetCookie?: boolean
  setCookieCount?: number
  setCookieNames?: string[]
} {
  if (!emitter || typeof emitter.getHeader !== 'function') {
    return {}
  }

  const setCookieHeader = emitter.getHeader('Set-Cookie')
  const setCookieValues = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : []
  const normalizedSetCookieValues = setCookieValues.map(value => String(value))

  return {
    contentLength: _normalizeHeaderValue(emitter.getHeader('Content-Length')),
    contentType: _normalizeHeaderValue(emitter.getHeader('Content-Type')),
    etag: _normalizeHeaderValue(emitter.getHeader('ETag')),
    hasSetCookie: normalizedSetCookieValues.length > 0,
    setCookieCount: normalizedSetCookieValues.length || undefined,
    setCookieNames: normalizedSetCookieValues.length
      ? normalizedSetCookieValues
          .map(value => value.split('=')[0]?.trim())
          .filter(Boolean)
      : undefined
  }
}

function _getEmitterType(emitter?: WarningEmitter): string | undefined {
  return emitter?.constructor?.name
}

function _getEventNames(emitter?: WarningEmitter): string[] | undefined {
  if (!emitter || typeof emitter.eventNames !== 'function') {
    return undefined
  }

  return emitter
    .eventNames()
    .slice(0, MAX_LOGGED_EVENT_NAMES)
    .map(eventName => _stringifyEventName(eventName))
}

function _getListenerCount(
  emitter: WarningEmitter | undefined,
  eventName: string
): number | undefined {
  if (!emitter || typeof emitter.listenerCount !== 'function') {
    return undefined
  }

  return emitter.listenerCount(eventName)
}

function _getListenerNames(
  emitter: WarningEmitter | undefined,
  eventName: string | symbol | undefined
): string[] | undefined {
  if (!eventName || !emitter || typeof emitter.rawListeners !== 'function') {
    return undefined
  }

  return emitter
    .rawListeners(eventName)
    .slice(0, MAX_LOGGED_LISTENER_NAMES)
    .map(listener => {
      const rawListener = _getOriginalListener(listener)

      return rawListener?.name || '<anonymous>'
    })
}

function _getStatusCode(emitter?: WarningEmitter): number | undefined {
  return typeof emitter?.statusCode === 'number'
    ? emitter.statusCode
    : undefined
}

function _normalizeHeaderValue(
  headerValue: number | string | string[] | undefined
): string | undefined {
  if (Array.isArray(headerValue)) {
    return headerValue.join(', ')
  }

  if (typeof headerValue === 'number') {
    return String(headerValue)
  }

  return headerValue
}

function _normalizeUnknownString(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }

  return undefined
}

function _getOriginalListener(listener: unknown): NamedListener | undefined {
  if (!_isNamedListener(listener)) {
    return undefined
  }

  if (_isWrappedListener(listener)) {
    return listener.listener
  }

  return listener
}

function _isNamedListener(value: unknown): value is NamedListener {
  return typeof value === 'function'
}

function _isWarningEmitter(value: unknown): value is WarningEmitter {
  if (!_isRecord(value)) {
    return false
  }

  return (
    typeof value.eventNames === 'function' ||
    typeof value.getHeader === 'function' ||
    typeof value.listenerCount === 'function' ||
    typeof value.rawListeners === 'function' ||
    'req' in value ||
    'statusCode' in value
  )
}

function _isWrappedListener(
  listener: NamedListener
): listener is NamedListener & { listener: NamedListener } {
  return _isNamedListener(listener.listener)
}

function _isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function _stringifyEventName(eventName: string | symbol | undefined): string {
  if (typeof eventName === 'symbol') {
    return eventName.toString()
  }

  return eventName ?? 'unknown'
}
