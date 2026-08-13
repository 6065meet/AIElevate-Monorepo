import { z } from 'zod'
import { PagingSchema } from '../Common/entities/pagination'
import { createSortSchema } from '../Common/entities/sort'

/**
 * Amount unit enum
 */
export const AmountUnitEnumSchema = z.enum(['dollar', 'percentage'])

/**
 * Code type enum
 */
export const CodeTypeEnumSchema = z.enum([
  'CPT',
  'HCPCS',
  'ICD',
  'DRG',
  'MS-DRG',
  'R-DRG',
  'S-DRG',
  'APS-DRG',
  'AP-DRG',
  'APR-DRG',
  'TRIS-DRG',
  'APC',
  'NDC',
  'HIPPS',
  'LOCAL',
  'EAPG',
  'CDT',
  'RC',
  'CDM'
])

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
 * Contract charge schema
 */
export const ContractChargeSchema = z.object({
  id: z.string(),
  amountUnit: AmountUnitEnumSchema,
  codeType: CodeTypeEnumSchema,
  code: z.string(), // example: "470", "175869"
  values: z.array(ChargeValueSchema), // List of values associated with each charge
  errors: z.array(ChargeErrorSchema).optional() // List of errors when contract is still in draft
})

/**
 * Sortable charge column field names
 * These represent the fields that can be used for sorting in the charges list
 */
export const SortableChargeFieldEnumSchema = z.enum([
  'id',
  'code',
  'codeType',
  'description',
  'plan',
  'contractedRate',
  'estimatedAmount'
])

/**
 * Type-safe sort schema for contract charges
 */
export const ContractChargeSortSchema = createSortSchema(
  SortableChargeFieldEnumSchema
)

/**
 * Request schema for GET /contracts/<contractId>/charges
 */
export const ContractChargesListRequestSchema = z.object({
  search: z.string().optional(), // on any of dynamic column
  codeType: CodeTypeEnumSchema.optional(),
  code: z.string().optional(),
  sort: ContractChargeSortSchema.optional(),
  paging: PagingSchema.optional()
  // Note: dynamic properties [values.label] would be added dynamically
})

/**
 * Response schema for GET /contracts/<contractId>/charges
 */
export const ContractChargesListResponseSchema = z.object({
  totals: z.object({
    count: z.number().int().nonnegative()
  }),
  docs: z.array(ContractChargeSchema),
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
