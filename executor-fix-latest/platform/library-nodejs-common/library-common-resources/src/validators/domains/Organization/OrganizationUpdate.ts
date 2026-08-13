import { z } from 'zod'
import { ConnectionDataSchema } from '../Connection/entities'
import {
  BaseOrganizationSummarySchema,
  OrganizationSummarySchema
} from './entities'

/**
 * Schema for organization update requests.
 * Uses pick() to explicitly define which fields are mutable.
 * Excludes: id, status, error_code, created_at, updated_at, connection_id, ehr_vendor_name
 * These fields are either system-generated or calculated by the backend.
 */
export const OrganizationUpdateRequestSchema =
  BaseOrganizationSummarySchema.pick({
    name: true,
    description: true,
    ehr_vendor_id: true,
    administrators: true,
    notes: true
  }).extend({
    // Connection data is required - ensures orphaned connections are always handled
    connection: ConnectionDataSchema,
    // Override to enforce stricter validation on mutable fields
    name: z.string().min(1, 'Name is required'),
    ehr_vendor_id: z.string().min(1, 'EHR Vendor ID is required'),
    administrators: z
      .array(z.email('Each administrator must be a valid email address'))
      .min(1, 'At least one administrator is required')
  })

export const OrganizationUpdateResponseSchema = OrganizationSummarySchema
