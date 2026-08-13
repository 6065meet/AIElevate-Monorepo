import z from 'zod'
import { ContractDetailsGetParamsSchema } from './ContractDetailsGet'
import { ContractSchema } from './entities/contracts'

export const ContractsStatusParamsSchema =
  ContractDetailsGetParamsSchema.extend({
    status: z
      .enum(['publish', 'deactivate', 'draft'])
      .describe(
        'Action to perform: publish (active), deactivate (inactive), or draft (draft)'
      )
  })

export const ContractsPutRequestSchema = ContractSchema.omit({
  id: true,
  payer_name: true,
  organization_names: true
}).partial()
