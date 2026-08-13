/**
 * Generated Zod validator for connections/entities/config.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const config = z
  .object({
    host: z.string().describe('Database server hostname or IP address'),
    port: z
      .number()
      .int()
      .gte(1)
      .lte(65535)
      .describe('Database server port number'),
    user: z.string().describe('Database username for authentication'),
    password: z.string().describe('Database password for authentication'),
    database: z.string().describe('Target database name'),
    type: z.enum(['sql', 'api']).describe('Type of connection').optional()
  })
  .describe(
    'Connection-specific configuration parameters that vary by connection type.'
  )
