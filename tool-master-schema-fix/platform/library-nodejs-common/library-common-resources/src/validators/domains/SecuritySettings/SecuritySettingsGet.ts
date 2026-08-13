import { z } from 'zod'
import { SecuritySettingsSchema } from './entities'

export const SecuritySettingsGetRequestSchema = z.object({})

export const SecuritySettingsGetResponseSchema = z.object({
  properties: SecuritySettingsSchema
})
