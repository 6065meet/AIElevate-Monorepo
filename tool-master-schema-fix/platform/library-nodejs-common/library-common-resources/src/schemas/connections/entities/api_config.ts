/**
 * Generated Zod validator for connections/entities/api_config.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { apiAuth } from './api_auth'
import { apiTestConfig } from './api_test_config'

export const apiConfig = z
  .object({
    type: z.literal('api').describe('API config discriminator.').default('api'),
    url: z.string().url().describe('Base URL of the API.'),
    headers: z
      .union([
        z.object({}).catchall(z.any()).describe('Default API request headers.'),
        z.null().describe('Default API request headers.')
      ])
      .describe('Default API request headers.')
      .optional(),
    auth: apiAuth.optional(),
    test: z
      .union([apiTestConfig, z.null()])
      .describe('Optional custom API connection test probe.')
      .optional()
  })
  .describe('Configuration parameters for an API connection.')
