import { describe, it } from 'vitest'
import { createPdfLogger } from '../createPdfLogger'

describe('Type Safety', () => {
  it('should prevent typos in default options at compile time', () => {
    // This test is mainly for compile-time type checking
    // If we had a typo like "logPageLoadingInternal" in the defaults,
    // TypeScript would now catch it due to the `satisfies RequiredPdfLoggerOptions`

    const logger = { info: () => {} }

    // These should all work fine
    createPdfLogger(logger)
    createPdfLogger(logger, { logPageLoadingInterval: 1000 })
    createPdfLogger(logger, { logPageReadyDelay: 3000 })
    createPdfLogger(logger, {
      logPageLoadingInterval: 1000,
      logPageReadyDelay: 3000
    })

    // If we uncommented this, TypeScript would complain:
    // createPdfLogger(logger, {
    //   logPageLoadingInternal: 1000  // <- Typo would be caught!
    // })
  })
})
