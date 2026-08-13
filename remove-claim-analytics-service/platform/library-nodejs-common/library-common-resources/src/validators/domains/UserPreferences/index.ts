import type { InferZodSchemas } from '../../utils/zod'
import { ParsedUserPreferenceSchema, UserPreferenceSchema } from './entities'
import {
  UserPreferenceDeleteParamsSchema,
  UserPreferenceDeleteResponseSchema
} from './UserPreferencesDelete'
import {
  UserPreferenceGetParamsSchema,
  UserPreferenceGetResponseSchema,
  UserPreferencesGetResponseSchema
} from './UserPreferencesGet'
import {
  UserPreferenceUpsertParamsSchema,
  UserPreferenceUpsertRequestSchema,
  UserPreferenceUpsertResponseSchema
} from './UserPreferencesUpsert'

export const userPreferencesDomainValidators = {
  UserPreferenceGetParamsSchema,
  UserPreferenceGetResponseSchema,

  UserPreferencesGetResponseSchema,

  UserPreferenceUpsertParamsSchema,
  UserPreferenceUpsertRequestSchema,
  UserPreferenceUpsertResponseSchema,

  UserPreferenceDeleteParamsSchema,
  UserPreferenceDeleteResponseSchema,

  UserPreferenceSchema,
  ParsedUserPreferenceSchema
}

export namespace UserPreferencesDomain {
  export const validators = userPreferencesDomainValidators

  type Validators = InferZodSchemas<typeof userPreferencesDomainValidators>

  export type UserPreferenceGetParams =
    Validators['UserPreferenceGetParamsSchema']
  export type UserPreferenceGetResponse =
    Validators['UserPreferenceGetResponseSchema']

  export type UserPreferencesGetResponse =
    Validators['UserPreferencesGetResponseSchema']

  export type UserPreferencesUpsertParams =
    Validators['UserPreferenceUpsertParamsSchema']
  export type UserPreferencesUpsertRequest =
    Validators['UserPreferenceUpsertRequestSchema']
  export type UserPreferencesUpsertResponse =
    Validators['UserPreferenceUpsertResponseSchema']

  export type UserPreferenceDeleteParams =
    Validators['UserPreferenceDeleteParamsSchema']
  export type UserPreferenceDeleteResponse =
    Validators['UserPreferenceDeleteResponseSchema']

  export type UserPreference = Validators['UserPreferenceSchema']
  export type ParsedUserPreference = Validators['ParsedUserPreferenceSchema']
}
