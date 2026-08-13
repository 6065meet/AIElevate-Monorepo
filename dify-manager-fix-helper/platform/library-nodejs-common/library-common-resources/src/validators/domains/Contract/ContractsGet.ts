import { z } from 'zod'
import {
  ContractSchema,
  ContractStatusEnumSchema,
  DateFilterSchema
} from './entities'

/**
 * Request schema for GET /contracts
 */
export const ContractsGetRequestSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(), // search by contract name (like)
  payers: z.string().array().optional(), // payer names
  organizationIds: z.string().array().optional(),
  effectiveDate: DateFilterSchema.optional(),
  endDate: DateFilterSchema.optional(),
  status: ContractStatusEnumSchema.optional()
})

/**
 * Response schema for GET /contracts
 */
export const ContractsGetResponseSchema = ContractSchema.array()
