import type { z } from 'zod'
import type { InferZodSchemas } from '../../utils/zod'
import {
  DenialCodeItemSchema,
  UNKNOWN_DENIAL_CODE_SENTINEL as UNKNOWN_DENIAL_CODE_SENTINEL_
} from './entities/denialCodes'
import {
  createDistinctFieldValuesParamsSchema as createDistinctFieldValuesParamsSchema_,
  type DistinctFieldValuesParams as DistinctFieldValuesParams_,
  type DistinctFieldValuesResponse as DistinctFieldValuesResponse_,
  DistinctFieldValuesResponseSchema
} from './entities/distinctFieldValues'
import { DistinctFieldValuesToEsQuery as DistinctFieldValuesToEsQuery_ } from './entities/distinctFieldValues/DistinctFieldValuesToEsQuery'
import {
  DeleteByQueryResponseSchema,
  DeleteOrUpdateByQueryFailureSchema,
  DeletionErrorSchema,
  EntityDeletionResultSchema,
  EsCreateDocumentResponseSchema,
  EsHitSchema,
  EsSearchResultsSchema,
  UpdateByQueryResponseSchema
} from './entities/elasticSearch'
import { ValidEmailSchema } from './entities/email'
import { RouteErrorSchema, RouteErrorStatusSchema } from './entities/errors'
import type {
  CursorPaginationListParams as CursorPaginationListParams_,
  OffsetPaginationListParams as OffsetPaginationListParams_
} from './entities/listParams'
import {
  OrganizationScopedByIdQuerySchema,
  OrganizationScopeQuerySchema,
  ServiceScopedByIdQuerySchema
} from './entities/listParams'
import {
  PaginationOutputMetadataSchema,
  paginationDefaultValues as paginationDefaultValues_
} from './entities/listParams/pagination'
import { DefaultReqHeadersSchema } from './entities/requests'
import { DefaultCreateOrUpdateCommonResponseSchema } from './entities/responses'
import {
  isServiceDenied as isServiceDenied_,
  isServicePaid as isServicePaid_,
  type ServicePaymentShape as ServicePaymentShape_
} from './entities/serviceStatus'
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
  ValidEmailSchema,

  /** Errors */

  RouteErrorSchema,
  RouteErrorStatusSchema,

  /** List Params */

  PaginationOutputMetadataSchema,
  OrganizationScopeQuerySchema,
  OrganizationScopedByIdQuerySchema,
  ServiceScopedByIdQuerySchema,

  /** Distinct Field Values */

  DistinctFieldValuesResponseSchema,

  /** Sort */

  SortOrderEnumSchema,

  /** Denial Codes */

  DenialCodeItemSchema,

  /** ElasticSearch */

  EsHitSchema,
  EsSearchResultsSchema,
  EsCreateDocumentResponseSchema,
  DeleteByQueryResponseSchema,
  UpdateByQueryResponseSchema,
  DeleteOrUpdateByQueryFailureSchema,
  EntityDeletionResultSchema,
  DeletionErrorSchema,

  /** Services */

  ServiceAiDataCreateOrUpdateResponseSchema,
  ServiceAiDataDeleteResponseSchema,
  ServiceAiDataDeleteBulkResponseSchema
}

export namespace CommonDomain {
  export const validators = commonDomainValidators
  export const paginationDefaultValues = paginationDefaultValues_
  export const createDistinctFieldValuesParamsSchema =
    createDistinctFieldValuesParamsSchema_
  export const DistinctFieldValuesToEsQuery = DistinctFieldValuesToEsQuery_

  type Validators = InferZodSchemas<typeof commonDomainValidators>

  /** Requests */

  export type DefaultReqHeaders = Validators['DefaultReqHeadersSchema']
  export type DefaultCreateOrUpdateCommonResponse =
    Validators['DefaultCreateOrUpdateCommonResponseSchema']
  export type ValidEmail = Validators['ValidEmailSchema']

  /** Route Errors */

  export type RouteError = Validators['RouteErrorSchema']
  export type RouteErrorStatus = Validators['RouteErrorStatusSchema']

  /** Pagination */

  export type PaginationOutputMetadata =
    Validators['PaginationOutputMetadataSchema']

  /** List Params */

  export type OffsetPaginationListParams = OffsetPaginationListParams_
  export type CursorPaginationListParams = CursorPaginationListParams_
  export type OrganizationScopeQuery =
    Validators['OrganizationScopeQuerySchema']
  export type OrganizationScopedByIdQuery =
    Validators['OrganizationScopedByIdQuerySchema']
  export type ServiceScopedByIdQuery =
    Validators['ServiceScopedByIdQuerySchema']

  /** Distinct Field Values */

  export type DistinctFieldValuesParams<TFieldEnum extends z.ZodTypeAny> =
    DistinctFieldValuesParams_<TFieldEnum>
  export type DistinctFieldValuesResponse = DistinctFieldValuesResponse_

  /** Sort */

  export type SortOrderEnum = Validators['SortOrderEnumSchema']

  /** Service status (denied / paid predicates) */

  export const isServiceDenied = isServiceDenied_
  export const isServicePaid = isServicePaid_
  export type ServicePaymentShape = ServicePaymentShape_

  /** Denial Codes */

  export const UNKNOWN_DENIAL_CODE_SENTINEL = UNKNOWN_DENIAL_CODE_SENTINEL_
  export type DenialCodeItem = Validators['DenialCodeItemSchema']

  /** ElasticSearch */

  export type EsHit = Validators['EsHitSchema']
  export type EsSearchResults = Validators['EsSearchResultsSchema']
  export type EsCreateDocumentResponse =
    Validators['EsCreateDocumentResponseSchema']
  export type DeleteByQueryResponse = Validators['DeleteByQueryResponseSchema']
  export type UpdateByQueryResponse = Validators['UpdateByQueryResponseSchema']
  export type DeleteOrUpdateByQueryFailure =
    Validators['DeleteOrUpdateByQueryFailureSchema']
  export type EntityDeletionResult = Validators['EntityDeletionResultSchema']
  export type DeletionError = Validators['DeletionErrorSchema']

  /** Services */

  export type ServiceAiDataCreateOrUpdateResponse =
    Validators['ServiceAiDataCreateOrUpdateResponseSchema']
  export type ServiceAiDataDeleteResponse =
    Validators['ServiceAiDataDeleteResponseSchema']
  export type ServiceAiDataDeleteBulkResponse =
    Validators['ServiceAiDataDeleteBulkResponseSchema']
}
