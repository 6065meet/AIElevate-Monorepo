/**
 * Generated Zod validator for connections/entities/config.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const config = z
  .object({
    type: z.enum(['sql', 'smb']).describe('Connection type identifier'),
    host: z
      .string()
      .describe('Database or SMB server hostname or IP address')
      .default(''),
    port: z
      .number()
      .int()
      .gte(1)
      .lte(65535)
      .describe('Server port number')
      .default(445),
    user: z.string().describe('Username for authentication').default(''),
    password: z.string().describe('Password for authentication').default(''),
    database: z
      .string()
      .describe('Target database name (used by SQL connections)')
      .default(''),
    share: z
      .string()
      .describe('SMB share name (used by SMB connections)')
      .default('')
  })
  .describe(
    'Connection-specific configuration parameters that vary by connection type.'
  )
