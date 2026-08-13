/**
 * Generated Zod validator for connections/entities/api_auth_oauth2_client_credentials.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const apiAuthOauth2ClientCredentials = z
  .object({
    type: z
      .literal('oauth2_client_credentials')
      .describe('OAuth2 client credentials authentication.')
      .default('oauth2_client_credentials'),
    token_url: z.string().url().describe('OAuth2 token endpoint URL.'),
    client_id: z.string().min(1).describe('OAuth2 client ID.'),
    client_secret: z.string().min(1).describe('OAuth2 client secret.'),
    token_endpoint_auth_method: z
      .enum(['client_secret_basic', 'client_secret_post', 'none'])
      .describe('How client credentials are sent to the OAuth2 token endpoint.')
      .default('client_secret_basic'),
    scopes: z
      .union([
        z.array(z.string()).describe('Optional OAuth2 scopes.'),
        z.null().describe('Optional OAuth2 scopes.')
      ])
      .describe('Optional OAuth2 scopes.')
      .optional(),
    audience: z
      .union([
        z.string().describe('Optional OAuth audience.'),
        z.null().describe('Optional OAuth audience.')
      ])
      .describe('Optional OAuth audience.')
      .optional(),
    token_request_headers: z
      .union([
        z
          .object({})
          .catchall(z.any())
          .describe('Optional headers for the OAuth2 token request.'),
        z.null().describe('Optional headers for the OAuth2 token request.')
      ])
      .describe('Optional headers for the OAuth2 token request.')
      .optional(),
    token_request_fields: z
      .union([
        z
          .object({})
          .catchall(z.any())
          .describe('Optional extra token request form fields.'),
        z.null().describe('Optional extra token request form fields.')
      ])
      .describe('Optional extra token request form fields.')
      .optional()
  })
  .describe('API authentication configuration for OAuth2 client credentials.')
