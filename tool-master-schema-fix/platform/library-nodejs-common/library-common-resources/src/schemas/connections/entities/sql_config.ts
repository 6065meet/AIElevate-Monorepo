/**
 * Generated Zod validator for connections/entities/sql_config.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const sqlConfig = z
  .object({
    type: z.literal('sql').describe('SQL config discriminator.').default('sql'),
    host: z.string().describe('Hostname or IP address of the SQL server.'),
    port: z
      .number()
      .int()
      .gte(1)
      .lte(65535)
      .describe('Port number to connect to the SQL server.'),
    user: z.string().describe('Username for SQL authentication.'),
    password: z.string().describe('Password for SQL authentication.'),
    database: z.string().describe('Name of the SQL database to connect to.'),
    share: z
      .union([
        z
          .string()
          .describe(
            'Legacy optional field tolerated by the connection-manager SQL model.'
          ),
        z
          .null()
          .describe(
            'Legacy optional field tolerated by the connection-manager SQL model.'
          )
      ])
      .describe(
        'Legacy optional field tolerated by the connection-manager SQL model.'
      )
      .optional()
  })
  .describe('Configuration parameters for a SQL database connection.')
