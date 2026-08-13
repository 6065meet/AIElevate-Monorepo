import { z } from 'zod'
import { ConnectionDataSchema } from '../Connection/entities'
import { OrganizationSchema } from './entities'

export const OrganizationCreateRequestSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  connection: ConnectionDataSchema,
  ehr_vendor_id: z.string().min(1, 'EHR Vendor ID is required'),
  administrators: z
    .array(z.email('Each administrator must be a valid email address'))
    .min(1, 'At least one administrator is required'),
  notes: z.boolean().optional()
})

export const OrganizationCreateResponseSchema = OrganizationSchema
