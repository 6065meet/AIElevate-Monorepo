import { z } from 'zod'
import { SortSchema } from '../Common/entities/sort'
import { ErrorTypeEnumSchema } from './ContractCharges'
import { PlanTypeEnumSchema } from './ContractProvisions'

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
 * Contract modifier schema
 */
export const ContractModifierSchema = z.object({
  id: z.string(),
  modifier: z.string(), // label
  licenseNumber: z.string(),
  payer: z.string(),
  plan: PlanTypeEnumSchema, // enum to be defined
  description: z.string(),
  errors: z.array(ModifierErrorSchema).optional() // List of errors when contract is still in draft
})

/**
 * Request schema for GET /contracts/<contractId>/modifiers
 */
export const ContractModifiersListRequestSchema = z.object({
  search: z.string().optional(), // any column
  licenseNumber: z.string().optional(),
  payer: z.string().optional(),
  plan: z.string().optional(),
  sort: SortSchema.optional(),
  paging: z
    .union([
      z.object({
        type: z.literal('limit-offset'),
        limit: z.number(),
        offset: z.number()
      }),
      z.object({
        type: z.literal('bookmark'),
        pageSize: z.number(),
        searchAfter: z.array(z.union([z.string(), z.number()])).optional()
      })
    ])
    .optional()
})

/**
 * Response schema for GET /contracts/<contractId>/modifiers
 */
export const ContractModifiersListResponseSchema = z.object({
  totals: z.object({
    count: z.number()
  }),
  docs: z.array(ContractModifierSchema),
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
