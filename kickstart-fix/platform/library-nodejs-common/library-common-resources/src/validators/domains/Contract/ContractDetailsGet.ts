import { z } from 'zod'
import { ContractSchema } from './entities'

/**
 * Request schema for GET /contracts/<contractId>
 */
export const ContractDetailsGetRequestSchema = z.object({
  id: z.string()
})

/**
 * Response schema for GET /contracts/<contractId>
 */
export const ContractDetailsGetResponseSchema = ContractSchema
