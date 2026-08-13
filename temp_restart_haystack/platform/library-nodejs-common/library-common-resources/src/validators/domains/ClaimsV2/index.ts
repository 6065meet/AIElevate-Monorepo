import type { InferZodSchemas } from '../../utils/zod'
import {
  ClaimsV2AppealStatusSchema,
  ClaimsV2FieldsMetadata,
  ClaimsV2FilterFieldsEnumSchema,
  ClaimsV2GetListParamsSchema,
  ClaimsV2GetListResponseSchema,
  ClaimsV2GetRequestSchema,
  ClaimsV2GetResponseSchema,
  ClaimsV2ListItemSchema,
  ClaimsV2SortFieldsEnumSchema
} from './ClaimsV2List'

export const claimsV2DomainValidators = {
  ClaimsV2GetListParamsSchema,
  ClaimsV2GetListResponseSchema,
  ClaimsV2GetRequestSchema,
  ClaimsV2GetResponseSchema,

  ClaimsV2ListItemSchema,
  ClaimsV2AppealStatusSchema,
  ClaimsV2FilterFieldsEnumSchema,
  ClaimsV2SortFieldsEnumSchema,
  ClaimsV2FieldsMetadata
}

export namespace ClaimsV2Domain {
  export const validators = claimsV2DomainValidators

  type Validators = InferZodSchemas<typeof claimsV2DomainValidators>

  export type ClaimsV2GetListParams = Validators['ClaimsV2GetListParamsSchema']
  export type ClaimsV2GetListResponse =
    Validators['ClaimsV2GetListResponseSchema']

  export type ClaimsV2GetRequest = Validators['ClaimsV2GetRequestSchema']
  export type ClaimsV2GetResponse = Validators['ClaimsV2GetResponseSchema']

  export type ClaimsV2ListItem = Validators['ClaimsV2ListItemSchema']
  export type ClaimsV2AppealStatus = Validators['ClaimsV2AppealStatusSchema']
  export type ClaimsV2FilterField = Validators['ClaimsV2FilterFieldsEnumSchema']
  export type ClaimsV2SortField = Validators['ClaimsV2SortFieldsEnumSchema']
}
