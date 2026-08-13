import { z } from 'zod'

/**
 * DELETE response schema for modifier deletion
 */
export const ContractModifierDeleteResponseSchema = z.object({
  message: z.string().describe('Success message confirming deletion')
})
