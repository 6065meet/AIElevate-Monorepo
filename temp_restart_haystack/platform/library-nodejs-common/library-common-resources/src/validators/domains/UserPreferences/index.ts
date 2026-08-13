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

export type { DataGridState } from '../../../types/dataGridState'
export {
  ALL_STANDARD_CHARGES_ALL_COLUMNS,
  ALL_STANDARD_CHARGES_FILTER_KEYS,
  ALL_STANDARD_CHARGES_SORTABLE_COLUMNS,
  CONTRACT_CHARGES_ALL_COLUMNS,
  CONTRACT_CHARGES_FILTER_KEYS,
  CONTRACT_CHARGES_SORTABLE_COLUMNS,
  CONTRACT_MODIFIERS_ALL_COLUMNS,
  CONTRACT_MODIFIERS_FILTER_KEYS,
  CONTRACT_MODIFIERS_SORTABLE_COLUMNS,
  CONTRACT_PROVISIONS_ALL_COLUMNS,
  CONTRACT_PROVISIONS_FILTER_KEYS,
  CONTRACT_PROVISIONS_SORTABLE_COLUMNS,
  CONTRACTS_ALL_COLUMNS,
  CONTRACTS_FILTER_KEYS,
  CONTRACTS_SORTABLE_COLUMNS,
  ColumnStatePreferenceSchema,
  createGridFilterValueSchema,
  EHR_CONNECTION_ALL_COLUMNS,
  EHR_CONNECTION_FILTER_KEYS,
  EHR_CONNECTION_SORTABLE_COLUMNS,
  EMAIL_DIGEST_REPORTS_ALL_COLUMNS,
  EMAIL_DIGEST_REPORTS_FILTER_KEYS,
  EMAIL_DIGEST_REPORTS_SORTABLE_COLUMNS,
  EMAIL_DIGEST_SCHEDULERS_ALL_COLUMNS,
  EMAIL_DIGEST_SCHEDULERS_FILTER_KEYS,
  EMAIL_DIGEST_SCHEDULERS_SORTABLE_COLUMNS,
  PAYERS_ALL_COLUMNS,
  PAYERS_FILTER_KEYS,
  PAYERS_FILTERABLE_COLUMN_IDS,
  PAYERS_SORTABLE_COLUMNS,
  ParsedUserPreferenceAllStandardChargesGridFilterSchema,
  ParsedUserPreferenceContractChargesGridFilterSchema,
  ParsedUserPreferenceContractModifiersGridFilterSchema,
  ParsedUserPreferenceContractProvisionsGridFilterSchema,
  ParsedUserPreferenceContractsGridFilterSchema,
  ParsedUserPreferenceEhrConnectionGridFilterSchema,
  ParsedUserPreferenceEmailDigestReportsGridFilterSchema,
  ParsedUserPreferenceEmailDigestSchedulersGridFilterSchema,
  ParsedUserPreferenceI18nSchema,
  ParsedUserPreferencePayersGridFilterSchema,
  ParsedUserPreferenceThemeSchema
} from './entities'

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
