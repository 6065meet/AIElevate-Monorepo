import { z } from 'zod'
import { ErrorTypeEnumSchema } from './ContractCharges'
import { TruePayProvisionSchema } from './entities'

/**
 * Provision error schema
 */
export const ProvisionErrorSchema = z.object({
  errorType: ErrorTypeEnumSchema,
  impactedRows: z.array(z.string()), // provisionId or nth if no ID available
  description: z.string(),
  note: z.string()
})

/**
 * Response schema for POST /contracts/<contractId>/provisions
 */
export const ContractProvisionsListResponseSchema = z.object({
  totals: z.object({
    count: z.number().int().nonnegative()
  }),
  docs: z.array(TruePayProvisionSchema),
  searchAfter: z.array(z.union([z.string(), z.number()])).optional() // For bookmark pagination
})

/**
 * Request schema for PATCH /contracts/<contractId>/provisions/<provisionId>
 */
export const ContractProvisionPatchRequestSchema = z.object({
  property: z.string(),
  value: z.string(),
  valueType: z.string() // string | number ...
})

/**
 * Response schema for PATCH /contracts/<contractId>/provisions/<provisionId>
 */
export const ContractProvisionPatchResponseSchema = z.object({
  property: z.string(),
  value: z.string(),
  valueType: z.string()
})
