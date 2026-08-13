export interface DebugLogger {
  debug: (...args: unknown[]) => void
  info: (...args: unknown[]) => void
  warn: (...args: unknown[]) => void
  error: (...args: unknown[]) => void
}

interface CreateLoggerOptions {
  debugEnabled?: boolean
  serviceName?: string
}

function createBrowserLog(
  level: 'debug' | 'info' | 'warn' | 'error',
  options: CreateLoggerOptions
) {
  const {
    debugEnabled = false,
    serviceName = 'service-ux-client-webapp-onboarding'
  } = options

  return (...args: unknown[]) => {
    if (level === 'debug' && !debugEnabled) {
      return
    }

    const [message, metadata] = args
    const logger = console[level]

    logger({
      level,
      service: serviceName,
      timestamp: new Date().toISOString(),
      message,
      metadata
    })
  }
}

/**
 * Returns a browser-safe structured logger for onboarding.
 */
export function createLogger(options: CreateLoggerOptions = {}): DebugLogger {
  return {
    debug: createBrowserLog('debug', options),
    info: createBrowserLog('info', options),
    warn: createBrowserLog('warn', options),
    error: createBrowserLog('error', options)
  }
}

/**
 * Backward-compatible alias for onboarding tests and older imports.
 */
export function getDebugLogger(debugEnabled: boolean): DebugLogger {
  return createLogger({ debugEnabled })
}
