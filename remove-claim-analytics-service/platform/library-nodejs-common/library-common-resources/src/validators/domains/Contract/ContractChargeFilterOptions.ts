import { z } from 'zod'

/**
 * Contract charge filter field enum for autocomplete
 * These represent the fields that can be used for autocomplete filtering
 */
export const ContractChargeFilterFieldEnumSchema = z.enum([
  'code',
  'codeType',
  'setting',
  'methodology',
  'payer',
  'plan',
  'description',
  'grossCharge',
  'discountedCash',
  'contractedRate',
  'minimumCharge',
  'maximumCharge',
  'estimatedAmount',
  'drugTypeOfMeasurement',
  'drugUnitOfMeasurement'
])

/**
 * Request schema for the Contract Charge Filter Options API
 */
export const ContractChargeFilterOptionsRequestSchema = z.object({
  field: ContractChargeFilterFieldEnumSchema,
  search: z.string().max(100, 'Search term too long').optional(),
  limit: z.number().int().positive().max(500).default(250).optional()
})

/**
 * Response schema for the Contract Charge Filter Options API
 */
export const ContractChargeFilterOptionsResponseSchema = z.object({
  field: ContractChargeFilterFieldEnumSchema,
  options: z.array(z.string())
})
