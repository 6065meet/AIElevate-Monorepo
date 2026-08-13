/**
 * Runtime web configuration shape.
 */
export type WebConfig = {
  restBaseUrl: string
  debug: boolean
}

/**
 * Builds web configuration from Vite environment variables.
 */
export function createWebConfig(): WebConfig {
  const restBaseUrl = '/api'
  const debug = import.meta.env.VITE_DEBUG === 'true'

  return {
    restBaseUrl,
    debug
  }
}
