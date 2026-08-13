/**
 * Extracts the explicit port from a URL string. Throws only when the URL is invalid.
 */
export function extractPort(url: string): string {
  try {
    const parsedUrl = new URL(url)
    return parsedUrl.port
  } catch (error) {
    throw new Error(`Invalid URL: ${url}`)
  }
}
