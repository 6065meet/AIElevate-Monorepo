import { z } from 'zod'
import { CommonDomain } from '../Common'
import { ParsedUserPreferenceSchema } from './entities'

export const UserPreferenceUpsertParamsSchema = z.object({
  preferenceName: z.string()
})

export const UserPreferenceUpsertRequestSchema = ParsedUserPreferenceSchema

export const UserPreferenceUpsertResponseSchema =
  CommonDomain.validators.DefaultCreateOrUpdateCommonResponseSchema
