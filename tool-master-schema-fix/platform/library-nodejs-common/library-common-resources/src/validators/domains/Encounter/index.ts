import type { InferZodSchemas } from '../../utils/zod'
import {
  EncounterAppealStatusSchema,
  EncounterFieldMapping,
  EncounterFieldsMetadata,
  EncounterFilterFieldsEnumSchema,
  EncounterGetDetailSchema,
  EncounterGetListParamsSchema,
  EncounterGetListResponseSchema,
  EncounterGetRequestSchema,
  EncounterGetResponseSchema,
  EncounterListItemSchema,
  EncounterMatchSummarySchema,
  EncounterSortFieldsEnumSchema,
  EncounterStatusSchema
} from './EncounterList'

export { EncounterFieldMapping, EncounterFieldsMetadata }
export type { EncounterDistinctField } from './EncounterList'

export const encounterDomainValidators = {
  EncounterGetListParamsSchema,
  EncounterGetListResponseSchema,
  EncounterGetRequestSchema,
  EncounterGetResponseSchema,
  EncounterGetDetailSchema,
  EncounterMatchSummarySchema,

  EncounterListItemSchema,
  EncounterStatusSchema,
  EncounterAppealStatusSchema,
  EncounterFilterFieldsEnumSchema,
  EncounterSortFieldsEnumSchema,
  EncounterFieldsMetadata
}

export namespace EncounterDomain {
  export const validators = encounterDomainValidators

  type Validators = InferZodSchemas<typeof encounterDomainValidators>

  export type EncounterGetListParams =
    Validators['EncounterGetListParamsSchema']
  export type EncounterGetListResponse =
    Validators['EncounterGetListResponseSchema']
  export type EncounterGetRequest = Validators['EncounterGetRequestSchema']
  export type EncounterGetResponse = Validators['EncounterGetResponseSchema']
  export type EncounterGetDetail = Validators['EncounterGetDetailSchema']
  export type EncounterMatchSummary = Validators['EncounterMatchSummarySchema']

  export type EncounterListItem = Validators['EncounterListItemSchema']
  export type EncounterStatus = Validators['EncounterStatusSchema']
  export type EncounterAppealStatus = Validators['EncounterAppealStatusSchema']
  export type EncounterFilterField =
    Validators['EncounterFilterFieldsEnumSchema']
  export type EncounterSortField = Validators['EncounterSortFieldsEnumSchema']
}
