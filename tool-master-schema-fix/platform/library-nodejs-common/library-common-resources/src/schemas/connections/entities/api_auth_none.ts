/**
 * Generated Zod validator for connections/entities/api_auth_none.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const apiAuthNone = z
  .object({
    type: z.literal('none').describe('No authentication.').default('none')
  })
  .describe('API authentication configuration for public APIs.')
