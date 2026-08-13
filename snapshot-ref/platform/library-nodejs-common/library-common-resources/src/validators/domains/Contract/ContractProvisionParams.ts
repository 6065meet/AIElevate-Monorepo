import z from 'zod'

export const ContractProvisionParamsSchema = z.object({
  provisionId: z.string().describe('The unique identifier of the provision')
})
