/**
 * Generated Zod validator for connections/entities/api_auth_api_key.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const apiAuthApiKey = z
  .object({
    type: z
      .literal('api_key')
      .describe('API key authentication.')
      .default('api_key'),
    placement: z
      .enum(['header', 'query'])
      .describe('Where to attach the API key.'),
    name: z.string().min(1).describe('Header or query parameter name.'),
    key: z.string().min(1).describe('API key value.')
  })
  .describe('API authentication configuration for API keys.')
