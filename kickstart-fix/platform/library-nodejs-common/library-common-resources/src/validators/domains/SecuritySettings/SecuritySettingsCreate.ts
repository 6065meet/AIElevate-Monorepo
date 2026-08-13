import { z } from 'zod'
import { SecuritySettingsSchema } from './entities'

export const SecuritySettingsCreateRequestSchema = z.object({
  config: SecuritySettingsSchema
})

export const SecuritySettingsCreateResponseSchema = z.object({
  success: z.boolean().optional(),
  message: z.string().optional(),
  error: z.string().optional()
})
