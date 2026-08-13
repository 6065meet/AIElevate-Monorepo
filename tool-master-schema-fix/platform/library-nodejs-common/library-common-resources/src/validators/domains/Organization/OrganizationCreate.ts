import { z } from 'zod'
import { ConnectionDataSchema } from '../Connection/entities'
import {
  BaseOrganizationSummarySchema,
  OrganizationMutationResponseSchema
} from './entities'

/**
 * Schema for organization creation requests.
 * Supports up to 2 connections (max 1 SQL + max 1 SMB).
 * Only the plural `connections` request shape is supported.
 */
export const OrganizationCreateRequestSchemaWithMultipleConnections =
  BaseOrganizationSummarySchema.pick({
    name: true,
    description: true,
    ehr_vendor_id: true,
    administrators: true,
    notes: true
  }).extend({
    // Only 'connections' array - no legacy 'connection' field
    connections: z
      .array(ConnectionDataSchema)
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
      ),
    // Override to enforce stricter validation on required fields
    name: z.string().min(1, 'Name is required'),
    ehr_vendor_id: z.string().min(1, 'EHR Vendor ID is required'),
    administrators: z
      .array(z.email('Each administrator must be a valid email address'))
      .min(1, 'At least one administrator is required')
  })

export const OrganizationCreateRequestSchema =
  OrganizationCreateRequestSchemaWithMultipleConnections

export const OrganizationCreateResponseSchema =
  OrganizationMutationResponseSchema
