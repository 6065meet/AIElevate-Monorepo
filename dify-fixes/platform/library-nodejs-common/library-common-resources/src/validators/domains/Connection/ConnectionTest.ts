import { z } from 'zod'
import { Schemas } from '../../../schemas'

export const ConnectionTestRequestSchema = Schemas.validators.connection.omit({
  id: true,
  created_at: true,
  updated_at: true,
  time: true // Omitted from request, added by service layer before sending to gateway
})

export const ConnectionTestResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  error: z.string().optional()
})
