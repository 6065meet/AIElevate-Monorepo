import { z } from 'zod'
import { PagingSchema } from '../Common/entities/pagination'
import { SortSchema } from '../Common/entities/sort'
import {
  ContractSchema,
  ContractStatusEnumSchema,
  DateFilterSchema
} from './entities'

/**
 * Request schema for GET /contracts
 */
export const ContractsGetRequestSchema = z.object({
  search: z.string().optional(), // search across name, payer, provider
  id: z.string().optional(),
  name: z.string().optional(), // search by contract name (like)
  payers: z.string().array().optional(), // payer names
  organizationIds: z.string().array().optional(),
  effectiveDate: DateFilterSchema.optional(),
  endDate: DateFilterSchema.optional(),
  status: ContractStatusEnumSchema.optional(),
  sort: SortSchema.optional(),
  paging: PagingSchema.optional()
})

/**
 * Response schema for GET /contracts (list format - backward compatible)
 */
export const ContractsGetResponseSchema = ContractSchema.array()

/**
 * Response schema for GET /contracts (paginated format)
 */
export const ContractsGetPaginatedResponseSchema = z.object({
  totals: z.object({
    count: z.number().int().nonnegative()
  }),
  docs: ContractSchema.array(),
  searchAfter: z.array(z.union([z.string(), z.number()])).optional()
})
