import { z } from 'zod'
import { ContractSchema } from './entities'

export const ContractsGetRequestSchema = z.object({
  organizationIds: z.array(z.string()).optional()
})

export const ContractsGetResponseSchema = z.object({
  contracts: ContractSchema.array()
})
