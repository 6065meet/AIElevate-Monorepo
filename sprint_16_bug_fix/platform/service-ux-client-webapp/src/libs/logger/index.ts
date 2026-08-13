export interface DebugLogger {
  debug: typeof console.debug | ((...args: any[]) => void)
  error: typeof console.error | ((...args: any[]) => void)
  log: typeof console.log | ((...args: any[]) => void)
  warn: typeof console.warn | ((...args: any[]) => void)
  info: typeof console.info | ((...args: any[]) => void)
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
