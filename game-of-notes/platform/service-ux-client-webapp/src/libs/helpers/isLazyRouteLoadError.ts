/**
 * Detects if an error is related to lazy-loaded route chunk failures.
 * This typically happens when the application is redeployed while a user
 * is browsing, causing chunk hash mismatches.
 *
 * Common error patterns:
 * - "Failed to fetch dynamically imported module"
 * - "Importing a module script failed"
 * - "ChunkLoadError: Loading chunk"
 * - "Failed to fetch" (when loading route chunks)
 */
export function isLazyRouteLoadError(error: unknown): boolean {
  if (!error) return false

  const errorMessage = error instanceof Error ? error.message : String(error)
  const errorName = error instanceof Error ? error.name : ''

  // Check for common lazy loading error patterns
  const lazyLoadErrorPatterns = [
    /Failed to fetch dynamically imported module/i,
    /Importing a module script failed/i,
    /ChunkLoadError/i,
    /Loading chunk.*failed/i,
    /Failed to fetch.*\.js/i, // Failed to fetch JS files
    /dynamically imported module/i,
    /Error loading.*route/i
  ]

  // Check if the error message matches any of the patterns
  const matchesPattern = lazyLoadErrorPatterns.some(pattern =>
    pattern.test(errorMessage)
  )

  // Check if it's a ChunkLoadError by name
  const isChunkLoadError = errorName === 'ChunkLoadError'

  return matchesPattern || isChunkLoadError
}
