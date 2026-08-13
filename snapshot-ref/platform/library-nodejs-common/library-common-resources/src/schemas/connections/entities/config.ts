/**
 * Generated Zod validator for connections/entities/config.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const config = z
  .discriminatedUnion('type', [
    z
      .object({
        type: z.literal('sql').describe('Connection type identifier'),
        host: z
          .string()
          .describe('Database server hostname or IP address')
          .default(''),
        port: z
          .number()
          .int()
          .gte(1)
          .lte(65535)
          .describe('Database server port number')
          .default(0),
        user: z
          .string()
          .describe('Database username for authentication')
          .default(''),
        password: z
          .string()
          .describe('Database password for authentication')
          .default(''),
        database: z.string().describe('Target database name').default('')
      })
      .describe('Configuration for SQL database connections'),
    z
      .object({
        type: z.literal('smb').describe('Connection type identifier'),
        host: z
          .string()
          .describe('SMB server hostname or IP address (without UNC prefix)')
          .default(''),
        port: z
          .number()
          .int()
          .gte(1)
          .lte(65535)
          .describe(
            'SMB server port number (default: 445 for SMB, 139 for legacy)'
          )
          .default(445),
        user: z
          .string()
          .describe(
            'SMB username for authentication (format: DOMAIN\\user or user@domain)'
          )
          .default(''),
        password: z
          .string()
          .describe('SMB password for authentication')
          .default('')
      })
      .describe(
        'Configuration for SMB (Server Message Block) file share connections'
      )
  ])
  .describe(
    'Connection-specific configuration parameters that vary by connection type.'
  )
