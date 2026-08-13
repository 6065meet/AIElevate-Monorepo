import type { Page } from 'puppeteer'

// Wait for 3 seconds by default before to give up on initial __PAGE_LOADING__ message
const PAGE_LOADING_LOG_TIMEOUT_MS = 3000

// Wait for 45s by default before to give up
const PAGE_READY_TIMEOUT_MS = 45000

/**
 * Waits for the page to be ready by listening for a specific console messages.
 * - Resolves if no __PAGE_LOADING__ captured in first PAGE_LOADING_LOG_TIMEOUT_MS seconds
 * - If __PAGE_LOADING__ captured, waits for __PAGE_READY__
 * - Rejects if __PAGE_READY__ not received within PAGE_READY_TIMEOUT_MS
 */
export function isPageReady(
  page: Page,
  timeout = PAGE_READY_TIMEOUT_MS
): Promise<void> {
  return new Promise((resolve, reject) => {
    let pageLoadingCaptured = false

    // Initial timer - resolve if no __PAGE_LOADING__
    const initialTimer = setTimeout(() => {
      if (!pageLoadingCaptured) {
        resolve()
      }
    }, PAGE_LOADING_LOG_TIMEOUT_MS)

    // Main timeout timer for __PAGE_READY__
    let readyTimer: NodeJS.Timeout | null = null

    page.on('console', msg => {
      if (msg.type() !== 'info') {
        return
      }

      if (msg.text() === '__PAGE_LOADING__' && !pageLoadingCaptured) {
        pageLoadingCaptured = true
        clearTimeout(initialTimer)

        // Start waiting for __PAGE_READY__
        readyTimer = setTimeout(() => {
          reject(
            new Error(
              'Page ready timeout: Page did not signal readiness within timeout.'
            )
          )
        }, timeout)
      }

      if (msg.text() === '__PAGE_READY__' && pageLoadingCaptured) {
        if (readyTimer) {
          clearTimeout(readyTimer)
        }
        resolve()
      }
    })
  })
}
