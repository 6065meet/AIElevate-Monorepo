import { z } from 'zod'
import { ClaimDetailSchema } from './entities'

export const ClaimGetRequestSchema = z.object({
  id: z.string().min(1, 'id cannot be empty')
})

export const ClaimGetResponseSchema = ClaimDetailSchema
