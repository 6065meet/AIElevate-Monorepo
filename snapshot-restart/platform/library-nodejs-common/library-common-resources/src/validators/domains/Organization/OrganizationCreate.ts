import { z } from 'zod'
import { ConnectionDataSchema } from '../Connection/entities'
import {
  BaseOrganizationSummarySchema,
  OrganizationSummarySchema
} from './entities'

/**
 * Schema for organization creation requests (Legacy - single connection).
 * Uses pick() to explicitly define which fields are required/allowed for creation.
 * Excludes: id, status, error_code, created_at, updated_at, connection_id, ehr_vendor_name
 * These fields are system-generated or calculated by the backend.
 *
 * @deprecated Use OrganizationCreateRequestSchemaWithMultipleConnections for new implementations.
 */
export const OrganizationCreateRequestSchema =
  BaseOrganizationSummarySchema.pick({
    name: true,
    description: true,
    ehr_vendor_id: true,
    administrators: true,
    notes: true
  }).extend({
    // Connection data is required for creation
    connection: ConnectionDataSchema,
    // Override to enforce stricter validation on required fields
    name: z.string().min(1, 'Name is required'),
    ehr_vendor_id: z.string().min(1, 'EHR Vendor ID is required'),
    administrators: z
      .array(z.email('Each administrator must be a valid email address'))
      .min(1, 'At least one administrator is required')
  })

/**
 * Schema for organization creation requests with multiple connections support.
 * Supports up to 2 connections (max 1 SQL + max 1 SMB).
 * This is a clean schema that only accepts 'connections' array - no legacy 'connection' field.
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

export const OrganizationCreateResponseSchema = OrganizationSummarySchema
