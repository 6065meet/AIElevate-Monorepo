import z from 'zod'
import { ContractDetailsGetParamsSchema } from './ContractDetailsGet'
import { ContractSchema } from './entities/contracts'

export const ContractsStatusParamsSchema =
  ContractDetailsGetParamsSchema.extend({
    status: z
      .enum(['publish', 'deactivate'])
      .describe('Action to perform: publish (active) or deactivate (inactive)')
  })

export const ContractsPutRequestSchema = ContractSchema.omit({
  id: true
}).partial()
