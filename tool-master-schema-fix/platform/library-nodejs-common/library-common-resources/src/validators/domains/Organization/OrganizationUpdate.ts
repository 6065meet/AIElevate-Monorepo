import { z } from 'zod'
import { ConnectionUpdateDataSchema } from '../Connection/entities'
import {
  BaseOrganizationSummarySchema,
  OrganizationMutationResponseSchema
} from './entities'

/**
 * Schema for organization update requests.
 * All fields are optional for partial updates.
 * Only the plural `connections` request shape is supported.
 */
export const OrganizationUpdateRequestSchemaWithMultipleConnections =
  BaseOrganizationSummarySchema.pick({
    name: true,
    description: true,
    ehr_vendor_id: true,
    administrators: true,
    notes: true
  })
    .partial()
    .extend({
      // Only 'connections' array - no legacy 'connection' field
      connections: z
        .array(ConnectionUpdateDataSchema)
        .min(1, 'At least one connection is required')
        .max(2, 'Maximum of 2 connections allowed')
        .refine(
          connections => {
            const sqlCount = connections.filter(c => c.type === 'sql').length
            const smbCount = connections.filter(c => c.type === 'smb').length
            return sqlCount <= 1 && smbCount <= 1
          },
          {
            message: 'Maximum of 1 SQL connection and 1 SMB connection allowed'
          }
        )
        .optional()
    })
    .strict()

export const OrganizationUpdateRequestSchema =
  OrganizationUpdateRequestSchemaWithMultipleConnections

export const OrganizationUpdateResponseSchema =
  OrganizationMutationResponseSchema
