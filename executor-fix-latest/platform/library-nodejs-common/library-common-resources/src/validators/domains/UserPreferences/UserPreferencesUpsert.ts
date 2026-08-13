import { z } from 'zod'
import { CommonDomain } from '../Common'

export const UserPreferenceUpsertParamsSchema = z.object({
  preferenceName: z.string()
})

export const UserPreferenceUpsertRequestSchema = z.object({
  value: z.string()
})

export const UserPreferenceUpsertResponseSchema =
  CommonDomain.validators.DefaultCreateOrUpdateCommonResponseSchema
