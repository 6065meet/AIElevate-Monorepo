import type { InferZodSchemas } from '../../utils/zod'
import {
  EsCreateDocumentResponseSchema,
  EsHitSchema,
  EsSearchResultsSchema
} from './entities/elasticSearch'
import { RouteErrorSchema, RouteErrorStatusSchema } from './entities/errors'
import type {
  CursorPaginationListParams as CursorPaginationListParams_,
  OffsetPaginationListParams as OffsetPaginationListParams_
} from './entities/listParams'
import {
  PaginationOutputMetadataSchema,
  paginationDefaultValues as paginationDefaultValues_
} from './entities/listParams/pagination'
import { DefaultReqHeadersSchema } from './entities/requests'
import { DefaultCreateOrUpdateCommonResponseSchema } from './entities/responses'
import {
  ServiceAiDataCreateOrUpdateResponseSchema,
  ServiceAiDataDeleteBulkResponseSchema,
  ServiceAiDataDeleteResponseSchema
} from './entities/services'
import { SortOrderEnumSchema } from './entities/sort'

export const commonDomainValidators = {
  /** Requests */

  DefaultReqHeadersSchema,
  DefaultCreateOrUpdateCommonResponseSchema,

  /** Errors */

  RouteErrorSchema,
  RouteErrorStatusSchema,

  /** List Params */

  PaginationOutputMetadataSchema,

  /** Sort */

  SortOrderEnumSchema,

  /** ElasticSearch */

  EsHitSchema,
  EsSearchResultsSchema,
  EsCreateDocumentResponseSchema,

  /** Services */

  ServiceAiDataCreateOrUpdateResponseSchema,
  ServiceAiDataDeleteResponseSchema,
  ServiceAiDataDeleteBulkResponseSchema
}

export namespace CommonDomain {
  export const validators = commonDomainValidators
  export const paginationDefaultValues = paginationDefaultValues_

  type Validators = InferZodSchemas<typeof commonDomainValidators>

  /** Requests */

  export type DefaultReqHeaders = Validators['DefaultReqHeadersSchema']
  export type DefaultCreateOrUpdateCommonResponse =
    Validators['DefaultCreateOrUpdateCommonResponseSchema']

  /** Route Errors */

  export type RouteError = Validators['RouteErrorSchema']
  export type RouteErrorStatus = Validators['RouteErrorStatusSchema']

  /** Pagination */

  export type PaginationOutputMetadata =
    Validators['PaginationOutputMetadataSchema']

  /** List Params */

  export type OffsetPaginationListParams = OffsetPaginationListParams_
  export type CursorPaginationListParams = CursorPaginationListParams_

  /** Sort */

  export type SortOrderEnum = Validators['SortOrderEnumSchema']

  /** ElasticSearch */

  export type EsHit = Validators['EsHitSchema']
  export type EsSearchResults = Validators['EsSearchResultsSchema']
  export type EsCreateDocumentResponse =
    Validators['EsCreateDocumentResponseSchema']

  /** Services */

  export type ServiceAiDataCreateOrUpdateResponse =
    Validators['ServiceAiDataCreateOrUpdateResponseSchema']
  export type ServiceAiDataDeleteResponse =
    Validators['ServiceAiDataDeleteResponseSchema']
  export type ServiceAiDataDeleteBulkResponse =
    Validators['ServiceAiDataDeleteBulkResponseSchema']
}
