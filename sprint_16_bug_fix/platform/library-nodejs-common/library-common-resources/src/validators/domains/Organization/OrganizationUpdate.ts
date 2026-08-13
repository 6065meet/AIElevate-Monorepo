import { z } from 'zod'
import { OrganizationSchema } from './entities'

export const OrganizationUpdateRequestSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  ehr_vendor_id: z.string().min(1, 'EHR Vendor ID is required'),
  connection_id: z.string(),
  administrators: z
    .array(z.email('Each administrator must be a valid email address'))
    .min(1, 'At least one administrator is required'),
  notes: z.boolean().optional()
})

export const OrganizationUpdateResponseSchema = OrganizationSchema
