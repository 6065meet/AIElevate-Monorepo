import { z } from 'zod'

export const endpointsSchema = z.enum([
  '/api/product-setup/logout',
  '/api/product-setup/verify-magic-link?code={token}&xhr=1',
  '/api/product-setup/admin-email',
  '/api/product-setup/needs-onboarding',
  '/api/product-setup/config',
  '/api/product-setup/admin-user',
  '/api/product-setup/config/apply',
  '/api/product-setup/config/test',
  '/api/product-setup/profile',
  '/api/product-setup/status',
  '/api/product-setup/request-magic-link'
])

export type Endpoint = z.infer<typeof endpointsSchema>

export type EndpointTokens = Record<string, string>

/**
 * Builds a full API URL for a product-setup endpoint.
 */
export function getApiUrl(endpoint: Endpoint, tokens?: EndpointTokens): string {
  return _replaceTokens(endpoint, tokens)
}

/**
 * Replaces endpoint token placeholders with provided values.
 */
function _replaceTokens(url: string, tokens?: EndpointTokens): string {
  if (!tokens) {
    return url
  }

  return Object.entries(tokens).reduce((result, [key, value]) => {
    const normalizedValue =
      value === null || value === undefined ? '' : String(value)
    return result.replace(`{${key}}`, normalizedValue)
  }, url)
}
