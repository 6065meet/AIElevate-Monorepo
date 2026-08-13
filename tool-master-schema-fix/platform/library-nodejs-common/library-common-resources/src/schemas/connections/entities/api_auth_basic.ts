/**
 * Generated Zod validator for connections/entities/api_auth_basic.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const apiAuthBasic = z
  .object({
    type: z
      .literal('basic')
      .describe('HTTP Basic authentication.')
      .default('basic'),
    username: z.string().min(1).describe('Basic auth username.'),
    password: z.string().min(1).describe('Basic auth password.')
  })
  .describe('API authentication configuration for HTTP Basic auth.')
