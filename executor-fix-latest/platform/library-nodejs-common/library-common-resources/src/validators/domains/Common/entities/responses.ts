import { z } from 'zod'

export const DefaultCreateOrUpdateCommonResponseSchema = z.object({
  success: z.boolean()
})
