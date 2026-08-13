import type { InferZodSchemas } from '../../utils/zod'
import {
  EsCreateDocumentResponseSchema,
  EsSearchResultsSchema
} from './entities/elasticSearch'
import { RouteErrorSchema, RouteErrorStatusSchema } from './entities/errors'
import {
  BookmarkPagingSchema,
  LimitOffsetPagingSchema,
  PagingSchema
} from './entities/pagination'
import { DefaultReqHeadersSchema } from './entities/requests'
import { DefaultCreateOrUpdateCommonResponseSchema } from './entities/responses'
import {
  ServiceAiDataCreateOrUpdateResponseSchema,
  ServiceAiDataDeleteBulkResponseSchema,
  ServiceAiDataDeleteResponseSchema
} from './entities/services'
import { createSortSchema } from './entities/sort'

export const commonDomainValidators = {
  DefaultReqHeadersSchema,
  DefaultCreateOrUpdateCommonResponseSchema,

  RouteErrorSchema,
  RouteErrorStatusSchema,

  PagingSchema,
  LimitOffsetPagingSchema,
  BookmarkPagingSchema,

  EsSearchResultsSchema,
  EsCreateDocumentResponseSchema,

  ServiceAiDataCreateOrUpdateResponseSchema,
  ServiceAiDataDeleteResponseSchema,
  ServiceAiDataDeleteBulkResponseSchema
}

export const connectionDomainTypeguards = {
  commonDomainValidators
}

// Re-export createSortSchema utility function
export { createSortSchema }

export namespace CommonDomain {
  export const validators = commonDomainValidators

  type Validators = InferZodSchemas<typeof commonDomainValidators>

  export type DefaultReqHeaders = Validators['DefaultReqHeadersSchema']
  export type DefaultCreateOrUpdateCommonResponse =
    Validators['DefaultCreateOrUpdateCommonResponseSchema']

  export type RouteError = Validators['RouteErrorSchema']
  export type RouteErrorStatus = Validators['RouteErrorStatusSchema']

  export type Paging = Validators['PagingSchema']
  export type LimitOffsetPaging = Validators['LimitOffsetPagingSchema']
  export type BookmarkPaging = Validators['BookmarkPagingSchema']

  export type EsSearchResults = Validators['EsSearchResultsSchema']
  export type EsCreateDocumentResponse =
    Validators['EsCreateDocumentResponseSchema']

  export type ServiceAiDataCreateOrUpdateResponse =
    Validators['ServiceAiDataCreateOrUpdateResponseSchema']
  export type ServiceAiDataDeleteResponse =
    Validators['ServiceAiDataDeleteResponseSchema']
  export type ServiceAiDataDeleteBulkResponse =
    Validators['ServiceAiDataDeleteBulkResponseSchema']
}
