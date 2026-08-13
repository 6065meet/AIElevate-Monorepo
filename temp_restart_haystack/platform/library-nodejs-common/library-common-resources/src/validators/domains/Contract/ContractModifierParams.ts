import { z } from 'zod'

export const ContractModifierParamsSchema = z.object({
  modifierId: z.string().describe('The unique identifier for the modifier')
})
