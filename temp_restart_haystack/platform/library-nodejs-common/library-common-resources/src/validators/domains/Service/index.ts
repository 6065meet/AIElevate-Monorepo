import type { InferZodSchemas } from '../../utils/zod'
import {
  ServiceAppealStatusSchema,
  ServiceFieldsMetadata,
  ServiceFilterFieldsEnumSchema,
  ServiceGetListParamsSchema,
  ServiceGetListResponseSchema,
  ServiceGetRequestSchema,
  ServiceGetResponseSchema,
  ServiceListItemSchema,
  ServiceSortFieldsEnumSchema
} from './ServiceList'

export const serviceDomainValidators = {
  ServiceGetListParamsSchema,
  ServiceGetListResponseSchema,
  ServiceGetRequestSchema,
  ServiceGetResponseSchema,

  ServiceListItemSchema,
  ServiceAppealStatusSchema,
  ServiceFilterFieldsEnumSchema,
  ServiceSortFieldsEnumSchema,
  ServiceFieldsMetadata
}

export namespace ServiceDomain {
  export const validators = serviceDomainValidators

  type Validators = InferZodSchemas<typeof serviceDomainValidators>

  export type ServiceGetListParams = Validators['ServiceGetListParamsSchema']
  export type ServiceGetListResponse =
    Validators['ServiceGetListResponseSchema']
  export type ServiceGetRequest = Validators['ServiceGetRequestSchema']
  export type ServiceGetResponse = Validators['ServiceGetResponseSchema']

  export type ServiceListItem = Validators['ServiceListItemSchema']
  export type ServiceAppealStatus = Validators['ServiceAppealStatusSchema']
  export type ServiceFilterField = Validators['ServiceFilterFieldsEnumSchema']
  export type ServiceSortField = Validators['ServiceSortFieldsEnumSchema']
}
