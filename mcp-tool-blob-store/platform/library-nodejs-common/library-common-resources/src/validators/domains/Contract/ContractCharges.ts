import { z } from 'zod'
import { TruePayStandardChargeSchema } from './TruePayValidators'

/**
 * Value type enum for charge values
 */
export const ChargeValueTypeEnumSchema = z.enum([
  'string',
  'string[]',
  'number',
  'number[]',
  'amount',
  'amount[]',
  'boolean',
  'boolean[]'
])

/**
 * Charge value schema
 */
export const ChargeValueSchema = z.object({
  label: z.string(), // label of the column on the UI
  value: z.string().nullable().optional(), // can be nullable
  valueType: ChargeValueTypeEnumSchema // define formatting on the UI
})

/**
 * Error type enum
 */
export const ErrorTypeEnumSchema = z.enum(['error', 'duplicate'])

/**
 * Charge error schema
 */
export const ChargeErrorSchema = z.object({
  errorType: ErrorTypeEnumSchema,
  impactedRows: z.array(z.string()), // chargeId or nth if no ID available
  description: z.string(),
  note: z.string()
})

/**
 * Response schema for GET /contracts/<contractId>/charges
 * Uses TruePayStandardChargeSchema which includes CMS conditional validations
 */
export const ContractChargesListResponseSchema = z.object({
  totals: z.object({
    count: z.number().int().nonnegative()
  }),
  docs: z.array(TruePayStandardChargeSchema),
  searchAfter: z.array(z.union([z.string(), z.number()])).optional() // For bookmark pagination
})

/**
 * Request schema for PATCH /contracts/<contractId>/charges/<chargeId>
 */
export const ContractChargePatchRequestSchema = z.object({
  property: z.string(),
  value: z.string(),
  valueType: ChargeValueTypeEnumSchema
})

/**
 * Response schema for PATCH /contracts/<contractId>/charges/<chargeId>
 */
export const ContractChargePatchResponseSchema = z.object({
  property: z.string(),
  value: z.string(),
  valueType: z.string()
})
