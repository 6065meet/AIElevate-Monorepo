import { z } from 'zod'
import { ConnectionUpdateDataSchema } from '../Connection/entities'
import {
  BaseOrganizationSummarySchema,
  OrganizationSummarySchema
} from './entities'

/**
 * Schema for organization update requests (Legacy - single connection).
 * Uses pick() and partial() to make all fields optional for updates.
 * Excludes: id, status, error_code, created_at, updated_at, connection_id, ehr_vendor_name
 * These fields cannot be updated directly.
 *
 * @deprecated Use OrganizationUpdateRequestSchemaWithMultipleConnections for new implementations.
 */
export const OrganizationUpdateRequestSchema =
  BaseOrganizationSummarySchema.pick({
    name: true,
    description: true,
    ehr_vendor_id: true,
    administrators: true,
    notes: true
  })
    .partial()
    .extend({
      // Connection data is optional for updates, password optional within connection
      connection: ConnectionUpdateDataSchema.optional()
    })

/**
 * Schema for organization update requests with multiple connections support.
 * All fields are optional for partial updates.
 * This is a clean schema that only accepts 'connections' array - no legacy 'connection' field.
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

export const OrganizationUpdateResponseSchema = OrganizationSummarySchema
