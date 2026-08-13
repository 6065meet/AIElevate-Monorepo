/**
 * Returns the app-relative file path from import.meta.url.
 * This is useful for debugging and identifying component locations.
 *
 * @param importMetaUrl - Pass import.meta.url from the calling component
 * @returns App-relative path (e.g., '/components/routes/MyComponent.tsx')
 *
 * @example
 * ```tsx
 * const FILEPATH = getCurrentFilePath(import.meta.url)
 * // Returns: '/components/routes/MyComponent.tsx'
 * ```
 */
export function getCurrentFilePath(importMetaUrl: string): string {
  try {
    // Convert file:// URL to path
    const url = new URL(importMetaUrl)
    const filePath = decodeURIComponent(url.pathname)

    // Find the src/ directory and get everything after it
    const srcIndex = filePath.indexOf('/src/')
    if (srcIndex !== -1) {
      // Return path starting from /src/
      return filePath.substring(srcIndex + 4) // +4 to skip '/src' but keep the leading slash
    }

    // Fallback: return the filename if we can't find src/
    const filename = filePath.split('/').pop() || 'unknown'
    return filename
  } catch (error) {
    console.error('Failed to parse file path from import.meta.url:', error)
    return 'unknown'
  }
}
