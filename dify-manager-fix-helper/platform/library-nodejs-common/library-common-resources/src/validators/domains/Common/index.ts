import type { InferZodSchemas } from '../../utils/zod'
import {
  BookmarkPagingSchema,
  DefaultReqHeadersSchema,
  LimitOffsetPagingSchema,
  PagingSchema,
  RouteErrorSchema,
  RouteErrorStatusSchema,
  ServiceAiDataCreateOrUpdateResponseSchema,
  ServiceAiDataDeleteResponseSchema
} from './entities'

export const commonDomainValidators = {
  DefaultReqHeadersSchema,
  RouteErrorSchema,
  RouteErrorStatusSchema,

  ServiceAiDataCreateOrUpdateResponseSchema,
  ServiceAiDataDeleteResponseSchema,

  PagingSchema,
  LimitOffsetPagingSchema,
  BookmarkPagingSchema
}

export const connectionDomainTypeguards = {
  commonDomainValidators
}

export namespace CommonDomain {
  export const validators = commonDomainValidators

  type Validators = InferZodSchemas<typeof commonDomainValidators>

  export type RouteError = Validators['RouteErrorSchema']
  export type DefaultReqHeaders = Validators['DefaultReqHeadersSchema']
  export type RouteErrorStatus = Validators['RouteErrorStatusSchema']

  export type ServiceAiDataCreateOrUpdateResponse =
    Validators['ServiceAiDataCreateOrUpdateResponseSchema']
  export type ServiceAiDataDeleteResponse =
    Validators['ServiceAiDataDeleteResponseSchema']

  export type Paging = Validators['PagingSchema']
  export type LimitOffsetPaging = Validators['LimitOffsetPagingSchema']
  export type BookmarkPaging = Validators['BookmarkPagingSchema']
}
