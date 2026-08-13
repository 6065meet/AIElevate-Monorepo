/**
 * Generated Zod validator for connections/connection.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { config } from './entities/config'

export const connection = z
  .object({
    id: z.string().describe('Unique identifier for the connection'),
    name: z
      .string()
      .describe('Display name of the connection')
      .default('connection_name'),
    type: z
      .enum(['sql', 'smb', 'api', 'elasticsearch', 'mongodb'])
      .describe('Type of connection')
      .default('sql'),
    frequency: z
      .enum(['hourly', 'daily', 'every 12 hours'])
      .describe('How often the connection should be processed')
      .default('daily'),
    time: z
      .string()
      .describe(
        'Time specification for when the connection should run (format: HH:mm:ss)'
      )
      .default('00:00:00'),
    config: config,
    created_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp when this connection was created')
      .default('1970-01-01T00:00:00+00:00'),
    updated_at: z
      .union([
        z
          .string()
          .datetime({ offset: true })
          .describe('Timestamp when this connection was last updated'),
        z.null().describe('Timestamp when this connection was last updated')
      ])
      .describe('Timestamp when this connection was last updated')
      .default('1970-01-01T00:00:00+00:00'),
    last_processed_at: z
      .union([
        z
          .string()
          .datetime({ offset: true })
          .describe(
            'Timestamp when this connection was last successfully processed'
          ),
        z
          .null()
          .describe(
            'Timestamp when this connection was last successfully processed'
          )
      ])
      .describe(
        'Timestamp when this connection was last successfully processed'
      )
      .default(null),
    error: z
      .union([
        z.string().describe('Last error message if the connection failed'),
        z.null().describe('Last error message if the connection failed')
      ])
      .describe('Last error message if the connection failed')
      .default(''),
    last_workflow_run_id: z
      .union([
        z
          .string()
          .describe(
            'ID of the last workflow run for this connection, used to prevent concurrent executions'
          ),
        z
          .null()
          .describe(
            'ID of the last workflow run for this connection, used to prevent concurrent executions'
          )
      ])
      .describe(
        'ID of the last workflow run for this connection, used to prevent concurrent executions'
      )
      .optional()
  })
  .describe(
    'Connection configuration for data source integrations including database connections and API endpoints.'
  )
