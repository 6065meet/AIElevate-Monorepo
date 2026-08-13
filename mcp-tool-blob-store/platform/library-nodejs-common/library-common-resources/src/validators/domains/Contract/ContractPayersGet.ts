import { z } from 'zod'
import { PagingSchema } from '../Common/entities/pagination'
import { SortSchema } from '../Common/entities/sort'
import { TruePayPayerSchema } from './entities'

/**
 * Request schema for GET /contracts/payers
 */
export const PayersGetRequestSchema = z.object({
  search: z.string().optional(), // search by payer name
  sort: SortSchema.optional(),
  paging: PagingSchema.optional()
})

/**
 * Response schema for GET /contracts/payers (paginated format)
 */
export const PayersGetPaginatedResponseSchema = z.object({
  totals: z.object({
    count: z.number().int().nonnegative()
  }),
  docs: TruePayPayerSchema.array(),
  searchAfter: z.array(z.union([z.string(), z.number()])).optional()
})
