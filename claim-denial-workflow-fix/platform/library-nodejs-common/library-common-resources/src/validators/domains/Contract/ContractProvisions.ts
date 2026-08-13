import { z } from 'zod'
import { PagingSchema } from '../Common/entities/pagination'
import { SortSchema } from '../Common/entities/sort'
import { ErrorTypeEnumSchema } from './ContractCharges'

/**
 * Plan type enum - to be defined based on actual values
 */
export const PlanTypeEnumSchema = z.enum([
  'PPO',
  'HMO',
  'EPO',
  'POS'
  // Add more plan types as needed
])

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
 * Contract provision schema
 */
export const ContractProvisionSchema = z.object({
  id: z.string(),
  payer: z.string(),
  plan: PlanTypeEnumSchema, // enum to be defined
  description: z.string(),
  errors: z.array(ProvisionErrorSchema).optional() // List of errors when contract is still in draft
})

/**
 * Request schema for POST /contracts/<contractId>/provisions
 */
export const ContractProvisionsListRequestSchema = z.object({
  search: z.string().optional(), // on payer or plan or description
  payer: z.string().optional(),
  plan: z.string().optional(),
  sort: SortSchema.optional(),
  paging: PagingSchema.optional()
})

/**
 * Response schema for POST /contracts/<contractId>/provisions
 */
export const ContractProvisionsListResponseSchema = z.object({
  totals: z.object({
    count: z.number().int().nonnegative()
  }),
  docs: z.array(ContractProvisionSchema),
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
