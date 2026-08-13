import { z } from 'zod'
import { ParsedUserPreferenceSchema } from './entities'

export const UserPreferenceGetParamsSchema = z.object({
  preferenceName: z.string()
})

export const UserPreferenceGetResponseSchema =
  ParsedUserPreferenceSchema.nullable()

export const UserPreferencesGetResponseSchema =
  ParsedUserPreferenceSchema.array()
