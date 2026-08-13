import { z } from 'zod'
import { ErrorTypeEnumSchema } from './ContractCharges'
import { TruePayModifierSchema } from './entities'

/**
 * Modifier error schema
 */
export const ModifierErrorSchema = z.object({
  errorType: ErrorTypeEnumSchema,
  impactedRows: z.array(z.string()), // modifierId or nth if no ID available
  description: z.string(),
  note: z.string()
})

/**
 * Response schema for GET /contracts/<contractId>/modifiers
 */
export const ContractModifiersListResponseSchema = z.object({
  totals: z.object({
    count: z.number()
  }),
  docs: z.array(TruePayModifierSchema),
  searchAfter: z.array(z.union([z.string(), z.number()])).optional()
})

/**
 * Request schema for PATCH /contracts/<contractId>/modifiers/<modifierId>
 */
export const ContractModifierPatchRequestSchema = z.object({
  property: z.string(),
  value: z.string(),
  valueType: z.string() // string | number ...
})

/**
 * Response schema for PATCH /contracts/<contractId>/modifiers/<modifierId>
 */
export const ContractModifierPatchResponseSchema = z.object({
  property: z.string(),
  value: z.string(),
  valueType: z.string()
})
