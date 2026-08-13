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

export type {
  DataGridState,
  PersistedDataGridState
} from '../../../types/dataGridState'
export {
  ACCOUNTS_ALL_COLUMNS,
  ACCOUNTS_FILTER_KEYS,
  ACCOUNTS_SORTABLE_COLUMNS,
  ALL_STANDARD_CHARGES_ALL_COLUMNS,
  ALL_STANDARD_CHARGES_FILTER_KEYS,
  ALL_STANDARD_CHARGES_SORTABLE_COLUMNS,
  CLAIM_FLOW_V2_CLAIM_FILES_ALL_COLUMNS,
  CLAIM_FLOW_V2_CLAIM_FILES_FILTER_KEYS,
  CLAIM_FLOW_V2_CLAIM_FILES_SORTABLE_COLUMNS,
  CLAIM_FLOW_V2_CLAIMS_ALL_COLUMNS,
  CLAIM_FLOW_V2_CLAIMS_FILTER_KEYS,
  CLAIM_FLOW_V2_CLAIMS_SORTABLE_COLUMNS,
  CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_ALL_COLUMNS,
  CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_FILTER_KEYS,
  CLAIM_FLOW_V2_ENCOUNTER_CLAIMS_SORTABLE_COLUMNS,
  CLAIM_FLOW_V2_ENCOUNTERS_ALL_COLUMNS,
  CLAIM_FLOW_V2_ENCOUNTERS_FILTER_KEYS,
  CLAIM_FLOW_V2_ENCOUNTERS_SORTABLE_COLUMNS,
  CLAIM_FLOW_V2_SERVICES_ALL_COLUMNS,
  CLAIM_FLOW_V2_SERVICES_FILTER_KEYS,
  CLAIM_FLOW_V2_SERVICES_SORTABLE_COLUMNS,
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
  ParsedUserPreferenceAccountsGridFilterSchema,
  ParsedUserPreferenceAllStandardChargesGridFilterSchema,
  ParsedUserPreferenceClaimFlowV2ClaimFilesGridFilterSchema,
  ParsedUserPreferenceClaimFlowV2ClaimsGridFilterSchema,
  ParsedUserPreferenceClaimFlowV2EncounterClaimsGridFilterSchema,
  ParsedUserPreferenceClaimFlowV2EncountersGridFilterSchema,
  ParsedUserPreferenceClaimFlowV2ServicesGridFilterSchema,
  ParsedUserPreferenceContractChargesGridFilterSchema,
  ParsedUserPreferenceContractModifiersGridFilterSchema,
  ParsedUserPreferenceContractProvisionsGridFilterSchema,
  ParsedUserPreferenceContractsGridFilterSchema,
  ParsedUserPreferenceEhrConnectionGridFilterSchema,
  ParsedUserPreferenceEhrConnectionV1GridFilterSchema,
  ParsedUserPreferenceEhrConnectionV2GridFilterSchema,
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
