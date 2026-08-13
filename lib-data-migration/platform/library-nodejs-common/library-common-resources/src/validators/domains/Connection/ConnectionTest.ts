import { z } from 'zod'
import { Schemas } from '../../../schemas'

export const ConnectionTestRequestSchema = Schemas.validators.connection.omit({
  id: true,
  created_at: true,
  updated_at: true
})

export const ConnectionTestResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  error: z.string().optional()
})
