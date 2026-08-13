import z from 'zod'
import { Schemas } from '../../../schemas'
import { ConnectionResponseSchema } from '../Connection/entities'

export const OrganizationStatusSchema = z
  .string()
  .transform(val => val.toLowerCase().trim())
  .pipe(z.enum(['healthy', 'disabled', 'error', 'unknown']))
  .catch('unknown')

export const OrganizationErrorCodeSchema = z.enum([
  'orphaned_connection',
  'missing_administrators',
  'invalid_vendor',
  'backend_error',
  'connection_failed'
])

// Base schema for organizations with discriminated union for status
const BaseOrganizationSchema = Schemas.validators.organization.extend({
  // FIXME - For some reasons those fields are sometimes missing. Make them nullish for now
  connection_id: Schemas.validators.organization.shape.connection_id.optional(),
  created_at: Schemas.validators.organization.shape.created_at.nullish(),
  updated_at: Schemas.validators.organization.shape.updated_at.nullish()
})

export const OrganizationSchema = z.discriminatedUnion('status', [
  BaseOrganizationSchema.extend({
    status: z.literal('error'),
    error_code: OrganizationErrorCodeSchema
  }),
  BaseOrganizationSchema.extend({
    status: z.enum(['healthy', 'disabled', 'unknown']),
    error_code: z.undefined().optional()
  })
])

export const OrganizationListSchema = z.object({
  docs: OrganizationSchema.array()
})

// Base schema for organization summaries - exported for use in create/update schemas
// Note: This schema includes ALL fields. Create/Update schemas should use pick()
// to select only mutable fields, excluding system-generated fields like:
// id, status, error_code, created_at, updated_at, connection_id, ehr_vendor_name
export const BaseOrganizationSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  ehr_vendor_id: z.string(),
  ehr_vendor_name: z.string().optional(), // EHR vendor display name for frontend convenience
  connection_id: z.string().optional(), // Optional to support migration to connection_ids array
  connection_ids: z.array(z.string()).optional(), // Array of connection IDs for multi-connection support
  administrators: z.array(z.string()).optional(),
  notes: z.boolean().optional(),
  created_at: z.string(),
  updated_at: z.string(),
  // Full connection object (without password) - optional to handle orgs without connections
  connection: ConnectionResponseSchema.optional(),
  // Array of connection objects for multi-connection support
  connections: z.array(ConnectionResponseSchema).optional()
})

export const OrganizationSummarySchema = z.discriminatedUnion('status', [
  BaseOrganizationSummarySchema.extend({
    status: z.literal('error'),
    error_code: OrganizationErrorCodeSchema
  }),
  BaseOrganizationSummarySchema.extend({
    status: z.enum(['healthy', 'disabled', 'unknown']).optional(),
    error_code: z.undefined().optional()
  })
])

// Create/update organization responses intentionally exclude embedded
// connection documents to keep the contract narrow and avoid drift.
export const OrganizationMutationResponseSchema =
  BaseOrganizationSummarySchema.pick({
    id: true,
    name: true,
    description: true,
    ehr_vendor_id: true,
    connection_id: true,
    connection_ids: true,
    administrators: true,
    notes: true,
    created_at: true,
    updated_at: true
  }).extend({
    status: OrganizationStatusSchema.optional(),
    error_code: OrganizationErrorCodeSchema.optional()
  })

export const EHRVendorSchema = z.object({
  name: z.string(),
  id: z.string()
})

export const EHRVendorListSchema = z.array(EHRVendorSchema)
