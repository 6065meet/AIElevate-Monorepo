/**
 * Generated Zod validator for connections/entities/mongodb_config.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const mongodbConfig = z
  .object({
    type: z
      .literal('mongodb')
      .describe('MongoDB config discriminator.')
      .default('mongodb'),
    uri: z
      .union([
        z.string().describe('Full MongoDB connection URI.'),
        z.null().describe('Full MongoDB connection URI.')
      ])
      .describe('Full MongoDB connection URI.')
      .optional(),
    hosts: z
      .union([
        z
          .array(z.string())
          .describe(
            'MongoDB host list or SRV endpoint when uri is not supplied.'
          ),
        z
          .null()
          .describe(
            'MongoDB host list or SRV endpoint when uri is not supplied.'
          )
      ])
      .describe('MongoDB host list or SRV endpoint when uri is not supplied.')
      .optional(),
    user: z
      .union([
        z.string().describe('MongoDB username.'),
        z.null().describe('MongoDB username.')
      ])
      .describe('MongoDB username.')
      .optional(),
    password: z
      .union([
        z.string().describe('MongoDB password.'),
        z.null().describe('MongoDB password.')
      ])
      .describe('MongoDB password.')
      .optional(),
    database: z
      .union([
        z.string().describe('Default MongoDB database.'),
        z.null().describe('Default MongoDB database.')
      ])
      .describe('Default MongoDB database.')
      .optional(),
    replica_set: z
      .union([
        z.string().describe('Replica set name.'),
        z.null().describe('Replica set name.')
      ])
      .describe('Replica set name.')
      .optional(),
    tls: z
      .union([
        z.boolean().describe('Whether TLS should be enabled.'),
        z.null().describe('Whether TLS should be enabled.')
      ])
      .describe('Whether TLS should be enabled.')
      .optional(),
    auth_source: z
      .union([
        z.string().describe('Authentication database.'),
        z.null().describe('Authentication database.')
      ])
      .describe('Authentication database.')
      .optional(),
    read_preference: z
      .union([
        z.literal('primary'),
        z.literal('primaryPreferred'),
        z.literal('secondary'),
        z.literal('secondaryPreferred'),
        z.literal('nearest'),
        z.literal(null)
      ])
      .describe('MongoDB read preference.')
      .optional(),
    directConnection: z
      .union([
        z.boolean().describe('Direct connection setting.'),
        z.null().describe('Direct connection setting.')
      ])
      .describe('Direct connection setting.')
      .optional()
  })
  .describe('Configuration parameters for a MongoDB connection.')
