import type { InferZodSchemas } from '../../utils/zod'
import {
  BaseOrganizationSummarySchema,
  OrganizationErrorCodeSchema,
  OrganizationListSchema,
  OrganizationSchema,
  OrganizationStatusSchema,
  OrganizationSummarySchema
} from './entities'
import {
  OrganizationCreateRequestSchema,
  OrganizationCreateRequestSchemaWithMultipleConnections,
  OrganizationCreateResponseSchema
} from './OrganizationCreate'
import {
  OrganizationDeleteRequestSchema,
  OrganizationDeleteResponseSchema
} from './OrganizationDelete'
import {
  OrganizationEhrNotesGetRequestSchema,
  OrganizationEhrNotesGetResponseSchema,
  OrganizationEhrNotesToggleRequestSchema,
  OrganizationEhrNotesToggleResponseSchema,
  OrganizationIdParamsSchema
} from './OrganizationEhrNote'
import {
  OrganizationGetResponseSchema,
  OrganizationSummaryGetRequestSchema,
  OrganizationSummaryGetResponseSchema,
  OrganizationsSummaryGetRequestSchema,
  OrganizationsSummaryGetResponseSchema
} from './OrganizationGet'
import {
  OrganizationFieldMapping,
  OrganizationFieldsMetadata,
  OrganizationFilterFieldsEnumSchema,
  OrganizationSortFieldsEnumSchema,
  OrganizationsAllQuerySchema,
  OrganizationsAllResponseSchema,
  OrganizationsGetListParamsSchema,
  OrganizationsGetListResponseSchema
} from './OrganizationList'
import {
  OrganizationStatusCheckRequestSchema,
  OrganizationStatusCheckResponseSchema
} from './OrganizationStatus'
import {
  OrganizationTestConnectionRequestSchema,
  OrganizationTestConnectionResponseSchema
} from './OrganizationTestConnection'
import {
  OrganizationUpdateRequestSchema,
  OrganizationUpdateRequestSchemaWithMultipleConnections,
  OrganizationUpdateResponseSchema
} from './OrganizationUpdate'

export const organizationDomainValidators = {
  OrganizationGetResponseSchema,

  OrganizationSummaryGetRequestSchema,
  OrganizationSummaryGetResponseSchema,

  OrganizationsSummaryGetRequestSchema,
  OrganizationsSummaryGetResponseSchema,

  OrganizationsGetListParamsSchema,
  OrganizationsGetListResponseSchema,
  OrganizationsAllQuerySchema,
  OrganizationsAllResponseSchema,
  OrganizationFilterFieldsEnumSchema,
  OrganizationSortFieldsEnumSchema,
  OrganizationFieldsMetadata,
  OrganizationFieldMapping,

  OrganizationCreateRequestSchema,
  OrganizationCreateRequestSchemaWithMultipleConnections,
  OrganizationCreateResponseSchema,

  OrganizationUpdateRequestSchema,
  OrganizationUpdateRequestSchemaWithMultipleConnections,
  OrganizationUpdateResponseSchema,

  OrganizationDeleteRequestSchema,
  OrganizationDeleteResponseSchema,

  OrganizationStatusCheckRequestSchema,
  OrganizationStatusCheckResponseSchema,

  OrganizationTestConnectionRequestSchema,
  OrganizationTestConnectionResponseSchema,

  OrganizationEhrNotesGetRequestSchema,
  OrganizationEhrNotesGetResponseSchema,

  OrganizationEhrNotesToggleRequestSchema,
  OrganizationEhrNotesToggleResponseSchema,

  OrganizationIdParamsSchema,

  BaseOrganizationSummarySchema,
  OrganizationSchema,
  OrganizationListSchema,
  OrganizationSummarySchema,
  OrganizationStatusSchema,
  OrganizationErrorCodeSchema
}

export namespace OrganizationDomain {
  export const validators = organizationDomainValidators

  type Validators = InferZodSchemas<typeof organizationDomainValidators>

  export type OrganizationGetResponse =
    Validators['OrganizationGetResponseSchema']

  export type OrganizationSummaryGetRequest =
    Validators['OrganizationSummaryGetRequestSchema']
  export type OrganizationSummaryGetResponse =
    Validators['OrganizationSummaryGetResponseSchema']

  export type OrganizationsSummaryGetRequest =
    Validators['OrganizationsSummaryGetRequestSchema']
  export type OrganizationsSummaryGetResponse =
    Validators['OrganizationsSummaryGetResponseSchema']

  export type OrganizationsGetListParams =
    Validators['OrganizationsGetListParamsSchema']
  export type OrganizationsGetListResponse =
    Validators['OrganizationsGetListResponseSchema']
  export type OrganizationsAllQuery = Validators['OrganizationsAllQuerySchema']
  export type OrganizationsAllResponse =
    Validators['OrganizationsAllResponseSchema']

  export type OrganizationCreateRequest =
    Validators['OrganizationCreateRequestSchema']
  export type OrganizationCreateRequestWithMultipleConnections =
    Validators['OrganizationCreateRequestSchemaWithMultipleConnections']
  export type OrganizationCreateResponse =
    Validators['OrganizationCreateResponseSchema']

  export type OrganizationUpdateRequest =
    Validators['OrganizationUpdateRequestSchema']
  export type OrganizationUpdateRequestWithMultipleConnections =
    Validators['OrganizationUpdateRequestSchemaWithMultipleConnections']
  export type OrganizationUpdateResponse =
    Validators['OrganizationUpdateResponseSchema']

  export type OrganizationDeleteRequest =
    Validators['OrganizationDeleteRequestSchema']
  export type OrganizationDeleteResponse =
    Validators['OrganizationDeleteResponseSchema']

  export type OrganizationStatusCheckRequest =
    Validators['OrganizationStatusCheckRequestSchema']
  export type OrganizationStatusCheckResponse =
    Validators['OrganizationStatusCheckResponseSchema']

  export type OrganizationTestConnectionRequest =
    Validators['OrganizationTestConnectionRequestSchema']
  export type OrganizationTestConnectionResponse =
    Validators['OrganizationTestConnectionResponseSchema']

  export type OrganizationEhrNotesGetRequest =
    Validators['OrganizationEhrNotesGetRequestSchema']
  export type OrganizationEhrNotesGetResponse =
    Validators['OrganizationEhrNotesGetResponseSchema']

  export type OrganizationEhrNotesToggleRequest =
    Validators['OrganizationEhrNotesToggleRequestSchema']
  export type OrganizationEhrNotesToggleResponse =
    Validators['OrganizationEhrNotesToggleResponseSchema']

  export type OrganizationIdParams = Validators['OrganizationIdParamsSchema']

  export type Organization = Validators['OrganizationSchema']
  export type OrganizationList = Validators['OrganizationListSchema']
  export type OrganizationSummary = Validators['OrganizationSummarySchema']
  export type OrganizationStatus = Validators['OrganizationStatusSchema']
  export type OrganizationErrorCode = Validators['OrganizationErrorCodeSchema']
}
