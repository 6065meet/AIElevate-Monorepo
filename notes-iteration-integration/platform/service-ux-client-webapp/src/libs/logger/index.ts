export interface DebugLogger {
  debug: typeof console.debug
  error: typeof console.error
  log: typeof console.log
  warn: typeof console.warn
  info: typeof console.info
}

let _debugLogger: DebugLogger | null = null

/**
 * Creates a debug logging function that only logs when in DEBUG mode.
 */
const createLog = (
  type: 'log' | 'debug' | 'error' | 'warn' | 'info',
  isDebug = false
) => {
  return isDebug
    ? console[type || 'log'].bind(console)
    : () => {
        /* no-op */
      }
}

/**
 * Returns a singleton instance of the debug logger.
 */
export const getDebugLogger = (isDebug = false) => {
  if (!_debugLogger) {
    _debugLogger = {
      debug: createLog('debug', isDebug),
      error: createLog('error', isDebug),
      log: createLog('log', isDebug),
      warn: createLog('warn', isDebug),
      info: createLog('info', isDebug)
    }
  }
  return _debugLogger
}
