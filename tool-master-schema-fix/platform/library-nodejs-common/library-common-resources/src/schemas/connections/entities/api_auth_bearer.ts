/**
 * Generated Zod validator for connections/entities/api_auth_bearer.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const apiAuthBearer = z
  .object({
    type: z
      .literal('bearer')
      .describe('Bearer token authentication.')
      .default('bearer'),
    token: z.string().min(1).describe('Bearer token value.')
  })
  .describe('API authentication configuration for static bearer tokens.')
