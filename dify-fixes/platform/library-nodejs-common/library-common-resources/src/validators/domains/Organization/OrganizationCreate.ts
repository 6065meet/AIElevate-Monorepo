import { z } from 'zod'
import { ConnectionDataSchema } from '../Connection/entities'
import {
  BaseOrganizationSummarySchema,
  OrganizationSummarySchema
} from './entities'

/**
 * Schema for organization creation requests.
 * Uses pick() to explicitly define which fields are required/allowed for creation.
 * Excludes: id, status, error_code, created_at, updated_at, connection_id, ehr_vendor_name
 * These fields are system-generated or calculated by the backend.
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

export const OrganizationCreateResponseSchema = OrganizationSummarySchema
