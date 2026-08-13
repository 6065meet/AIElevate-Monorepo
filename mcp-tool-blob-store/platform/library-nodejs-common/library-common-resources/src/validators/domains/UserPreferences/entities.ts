import { z } from 'zod'
import { Schemas } from '../../../schemas'

export const UserPreferenceSchema = Schemas.validators.userPreference.extend({
  _id: z.string().optional()
})

/**
 * Schemas for parsed user preferences based on a discriminated union.
 */

export const ParsedUserPreferenceBaseSchema = z.object({
  _id: z.string().optional()
})

export const ParsedUserPreferenceI18nSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('i18nextLng'),
    value: z.object({
      i18nextLng: z.enum(['en', 'fr'])
    })
  })

export const ParsedUserPreferenceThemeSchema =
  ParsedUserPreferenceBaseSchema.extend({
    name: z.literal('theme'),
    value: z.object({
      theme: z.enum(['light', 'dark', 'system'])
    })
  })

/**
 * Schema for the response of the /kpi/welcome endpoint.
 */
export const ParsedUserPreferenceSchema = z.discriminatedUnion('name', [
  ParsedUserPreferenceI18nSchema,
  ParsedUserPreferenceThemeSchema
])

export type T = z.infer<typeof ParsedUserPreferenceSchema>
