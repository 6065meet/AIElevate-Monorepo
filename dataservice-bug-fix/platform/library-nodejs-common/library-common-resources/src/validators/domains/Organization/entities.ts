import z from 'zod'
import { Schemas } from '../../../schemas'
import {
  ConnectionFrequencySchema,
  ConnectionSchema
} from '../Connection/entities'

export const OrganizationStatusSchema = z
  .string()
  .transform(val => val.toLowerCase().trim())
  .pipe(z.enum(['healthy', 'disabled', 'error', 'unknown']))
  .catch('unknown')

export const OrganizationSchema = Schemas.validators.organization.extend({
  status: OrganizationStatusSchema,
  // FIXME - For some reasons those fields are sometimes missing. Make them nullish for now
  created_at: Schemas.validators.organization.shape.created_at.nullish(),
  updated_at: Schemas.validators.organization.shape.updated_at.nullish(),
  // Backward compatibility for old documents that may have frequency fields
  // REMOVE once all documents are updated
  frequency: ConnectionFrequencySchema.optional(),
  frequency_start_time: z.string().optional()
})

export const OrganizationListSchema = z.object({
  docs: OrganizationSchema.array()
})

export const OrganizationSummarySchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  description: z.string().optional(),
  ehr_vendor_id: z.string(),
  connection_id: z.string(),
  administrators: z.array(z.string()).optional(),
  notes: z.boolean().optional(),
  status: OrganizationStatusSchema.optional(),
  last_processed_at: ConnectionSchema.shape.last_processed_at, // mapped from connection's last_processed_at
  frequency: ConnectionFrequencySchema, // mapped from connection's frequency
  time: z.string() // mapped from connection's time
})

export const EHRVendorSchema = z.object({
  name: z.string(),
  id: z.string()
})

export const EHRVendorListSchema = z.array(EHRVendorSchema)
