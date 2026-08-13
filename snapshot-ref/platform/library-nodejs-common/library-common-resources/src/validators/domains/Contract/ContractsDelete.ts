import z from 'zod'

export const ContractDeleteResponseSchema = z.object({
  contracts: z.number(),
  modifiers: z.number(),
  provisions: z.number(),
  standard_charges: z.number(),
  errors: z.array(z.any())
})
