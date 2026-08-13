import { z } from 'zod'
import { TruePayContractSchema } from './entities'

/**
 * Schema for a single contract response (TruePay contract without cms object)
 */
export const ContractGetResponseSchema = TruePayContractSchema.omit({
  cms: true
})

/**
 * Response schema for GET /contracts (paginated format)
 */
export const ContractsGetPaginatedResponseSchema = z.object({
  totals: z.object({
    count: z.number().int().nonnegative()
  }),
  docs: ContractGetResponseSchema.array(),
  searchAfter: z.array(z.union([z.string(), z.number()])).optional()
})
