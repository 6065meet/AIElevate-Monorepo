import type { InferZodSchemas } from '../../utils/zod'
import {
  ServiceAppealStatusSchema,
  ServiceFieldMapping,
  ServiceFieldsMetadata,
  ServiceFilterFieldsEnumSchema,
  ServiceGetDetailSchema,
  ServiceGetListParamsSchema,
  ServiceGetListResponseSchema,
  ServiceGetRequestSchema,
  ServiceGetResponseSchema,
  ServiceListItemSchema,
  ServiceMatchSummarySchema,
  ServiceSortFieldsEnumSchema
} from './ServiceList'

export { ServiceFieldMapping, ServiceFieldsMetadata }
export type { ServiceDistinctField } from './ServiceList'

export const serviceDomainValidators = {
  ServiceGetListParamsSchema,
  ServiceGetListResponseSchema,
  ServiceGetRequestSchema,
  ServiceGetResponseSchema,
  ServiceGetDetailSchema,
  ServiceMatchSummarySchema,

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
  export type ServiceGetDetail = Validators['ServiceGetDetailSchema']
  export type ServiceMatchSummary = Validators['ServiceMatchSummarySchema']

  export type ServiceListItem = Validators['ServiceListItemSchema']
  export type ServiceAppealStatus = Validators['ServiceAppealStatusSchema']
  export type ServiceFilterField = Validators['ServiceFilterFieldsEnumSchema']
  export type ServiceSortField = Validators['ServiceSortFieldsEnumSchema']
}
