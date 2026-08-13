import type { Optional } from '@/library-common-resources/types/helpers'

interface Logger {
  readonly info: (message: string) => void
}

interface PdfLoggerOptions {
  readonly logPageLoadingInterval?: number
  readonly logPageReadyDelay?: number
}

type RequiredPdfLoggerOptions = Required<PdfLoggerOptions>

/**
 * Return a pdfLogger with `start` and `ready` functions to display a log message when the page
 * is supposed to be "ready" to be printable.
 * It's up to the caller implementation to know when to call the ready function.
 *
 * This message will likely be printed in a Puppeteer browser instance then caught by the
 * rest of the middleware implementation before sending the response.
 */
export function createPdfLogger(logger: Logger, options?: PdfLoggerOptions) {
  const defaultOptions = {
    logPageLoadingInterval: 500,
    logPageReadyDelay: 2000
  } satisfies RequiredPdfLoggerOptions

  const finalOptions: RequiredPdfLoggerOptions = {
    ...defaultOptions,
    ...options
  }

  let interval: Optional<NodeJS.Timeout>
  let timeout: Optional<NodeJS.Timeout>
  let isReady = false

  return {
    /**
     * Start the logger, which will log a message every 500ms until `ready` is called.
     */
    start() {
      if (interval) {
        return this
      }

      interval = setInterval(() => {
        logger.info('__PAGE_LOADING__')
      }, finalOptions.logPageLoadingInterval)

      return this
    },

    /**
     * Signal that the page is ready to be printed.
     */
    ready() {
      if (!interval) {
        return this
      }

      this.terminate()

      if (timeout) {
        return this
      }

      // Wait a bit some potential components redraws after network fetches.
      timeout = setTimeout(() => {
        logger.info('__PAGE_READY__')
        isReady = true

        clearTimeout(timeout)
        timeout = undefined
      }, finalOptions.logPageReadyDelay)

      return this
    },

    /**
     * Check if the logger is ready.
     */
    isReady() {
      return isReady
    },

    /**
     * Terminate the logger, stopping the interval and clearing any timeouts.
     */
    terminate() {
      if (interval) {
        clearInterval(interval)
        interval = undefined
      }

      return this
    }
  }
}
