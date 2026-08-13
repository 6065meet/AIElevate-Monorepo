import { z } from 'zod'
import { ContractSchema } from './entities/contracts'

export const ContractDetailsGetParamsSchema = z.object({
  contractId: z.string().describe('The unique identifier of the contract')
})

/**
 * Schema for getting contract details response.
 */
export const ContractDetailsGetResponseSchema = ContractSchema
