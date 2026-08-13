import type { InferZodSchemas } from '../../utils/zod'
import {
  EncounterFieldsMetadata,
  EncounterFilterFieldsEnumSchema,
  EncounterGetListParamsSchema,
  EncounterGetListResponseSchema,
  EncounterGetRequestSchema,
  EncounterGetResponseSchema,
  EncounterListItemSchema,
  EncounterSortFieldsEnumSchema,
  EncounterStatusSchema
} from './EncounterList'

export const encounterDomainValidators = {
  EncounterGetListParamsSchema,
  EncounterGetListResponseSchema,
  EncounterGetRequestSchema,
  EncounterGetResponseSchema,

  EncounterListItemSchema,
  EncounterStatusSchema,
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

  export type EncounterListItem = Validators['EncounterListItemSchema']
  export type EncounterStatus = Validators['EncounterStatusSchema']
  export type EncounterFilterField =
    Validators['EncounterFilterFieldsEnumSchema']
  export type EncounterSortField = Validators['EncounterSortFieldsEnumSchema']
}
