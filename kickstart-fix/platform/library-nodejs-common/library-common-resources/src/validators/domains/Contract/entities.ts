import { z } from 'zod'
import { ISODateStringSchema, ISODateTimeStringSchema } from '../../utils/dates'

/**
 * Contract status enum.
 */
export const ContractStatusEnumSchema = z.enum([
  'active',
  'draft',
  'expired',
  'inactive'
])

/**
 * Contract internal status enum.
 */
export const ContractInternalStatusEnumSchema = z.enum([
  // no completed contracts uploaded yet
  'missingContract',
  // contracts being uploaded
  'uploadInProgress',
  // just after upload, processing uploaded Contract
  'processing',
  // processed, available for inline edition
  'draft',
  // read-only, used by RR
  'published'
])

/**
 * Date filter operator schema
 */
export const DateFilterOperatorSchema = z.enum(['>=', '>', '<', '<='])

/**
 * Date filter schema with operator and value
 */
export const DateFilterSchema = z.object({
  operator: DateFilterOperatorSchema,
  value: z.string() // iso-date
})

/**
 * Contract entity schema.
 */
export const ContractSchema = z.object({
  id: z.string(),
  contractName: z.string(),
  payer: z.string(),
  provider: z.string(),
  organizationIds: z.string().array(),
  effectiveDate: ISODateStringSchema,
  endDate: ISODateStringSchema,
  status: ContractStatusEnumSchema,
  createdAt: ISODateTimeStringSchema.optional(),
  _status: ContractInternalStatusEnumSchema,
  _uploadUrl: z.string().optional() // returned only if `missingContract`
})
