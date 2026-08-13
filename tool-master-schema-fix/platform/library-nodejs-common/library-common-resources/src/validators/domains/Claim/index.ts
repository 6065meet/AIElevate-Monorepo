import type { InferZodSchemas } from '../../utils/zod'
import {
  ClaimEdiBulkDownloadRequestSchema,
  ClaimEdiBulkDownloadResponseSchema
} from './ClaimEdiBulkDownload'
import {
  ClaimEdiBulkDownloadByEncounterParamsSchema,
  ClaimEdiBulkDownloadByEncounterRequestSchema
} from './ClaimEdiBulkDownloadByEncounter'
import {
  ClaimEdiFileGetRequestSchema,
  ClaimEdiFileGetResponseSchema
} from './ClaimEdiFileGet'
import { ClaimFeedbackCreateRequestSchema } from './ClaimFeedbackCreate'
import {
  ClaimFilterFieldEnumSchema,
  ClaimFilterOptionsRequestSchema,
  ClaimFilterOptionsResponseSchema
} from './ClaimFilterOptions'
import { ClaimGetRequestSchema, ClaimGetResponseSchema } from './ClaimGet'
import {
  ClaimFilterSchema,
  ClaimGetListParamsSchema,
  ClaimGetListResponseSchema,
  ClaimListRequestSchema,
  ClaimListResponseSchema,
  ClaimRangeFilterSchema,
  ClaimTermsFilterSchema
} from './ClaimList'
import {
  ClaimLogsGetRequestSchema,
  ClaimLogsGetResponseSchema
} from './ClaimLogsGet'
import { ClaimNotesRequestSchema, ClaimNotesResponseSchema } from './ClaimNotes'
import { ClaimTopNRequestSchema } from './ClaimTopN'
import {
  ClaimDetailSchema,
  ClaimExecutionsSteps,
  ClaimSchema,
  ClaimStatusSchema,
  ClaimSummarySchema
} from './entities'
import {
  ensureClaimSortField,
  ensureClaimSortOrder,
  ensureClaimStatus
} from './typeguards'

export const claimDomainValidators = {
  ClaimGetRequestSchema,
  ClaimGetResponseSchema,

  ClaimListRequestSchema,
  ClaimListResponseSchema,

  ClaimFilterOptionsRequestSchema,
  ClaimFilterOptionsResponseSchema,

  ClaimNotesRequestSchema,
  ClaimNotesResponseSchema,

  ClaimTopNRequestSchema,

  ClaimLogsGetRequestSchema,
  ClaimLogsGetResponseSchema,

  ClaimEdiFileGetRequestSchema,
  ClaimEdiFileGetResponseSchema,

  ClaimEdiBulkDownloadRequestSchema,
  ClaimEdiBulkDownloadResponseSchema,

  ClaimEdiBulkDownloadByEncounterParamsSchema,
  ClaimEdiBulkDownloadByEncounterRequestSchema,

  ClaimFeedbackCreateRequestSchema,

  /** List Params */

  ClaimGetListParamsSchema,
  ClaimGetListResponseSchema,

  /** Entities */

  ClaimSchema,
  ClaimSummarySchema,
  ClaimDetailSchema,
  ClaimStatusSchema,
  ClaimFilterFieldEnumSchema,

  ClaimFilterSchema,
  ClaimTermsFilterSchema,
  ClaimRangeFilterSchema,

  ClaimExecutionsSteps
}

const claimDomainTypeguards = {
  ensureClaimStatus,
  ensureClaimSortField,
  ensureClaimSortOrder
}

export namespace ClaimDomain {
  export const validators = claimDomainValidators
  export const typeguards = claimDomainTypeguards

  type Validators = InferZodSchemas<typeof claimDomainValidators>

  export type ClaimGetRequest = Validators['ClaimGetRequestSchema']
  export type ClaimGetResponse = Validators['ClaimGetResponseSchema']

  export type ClaimListRequest = Validators['ClaimListRequestSchema']
  export type ClaimListResponse = Validators['ClaimListResponseSchema']

  export type ClaimFilterOptionsRequest =
    Validators['ClaimFilterOptionsRequestSchema']
  export type ClaimFilterOptionsResponse =
    Validators['ClaimFilterOptionsResponseSchema']

  export type ClaimNotesRequest = Validators['ClaimNotesRequestSchema']
  export type ClaimNotesResponse = Validators['ClaimNotesResponseSchema']

  export type ClaimTopNRequest = Validators['ClaimTopNRequestSchema']

  export type ClaimLogsGetRequest = Validators['ClaimLogsGetRequestSchema']
  export type ClaimLogsGetResponse = Validators['ClaimLogsGetResponseSchema']

  export type ClaimEdiFileGetRequest =
    Validators['ClaimEdiFileGetRequestSchema']
  export type ClaimEdiFileGetResponse =
    Validators['ClaimEdiFileGetResponseSchema']

  export type ClaimEdiBulkDownloadRequest =
    Validators['ClaimEdiBulkDownloadRequestSchema']
  export type ClaimEdiBulkDownloadResponse =
    Validators['ClaimEdiBulkDownloadResponseSchema']

  export type ClaimEdiBulkDownloadByEncounterParams =
    Validators['ClaimEdiBulkDownloadByEncounterParamsSchema']
  export type ClaimEdiBulkDownloadByEncounterRequest =
    Validators['ClaimEdiBulkDownloadByEncounterRequestSchema']

  export type ClaimFeedbackCreateRequest =
    Validators['ClaimFeedbackCreateRequestSchema']

  /**
   * List Params
   */

  export type ClaimGetListParams = Validators['ClaimGetListParamsSchema']
  export type ClaimGetListResponse = Validators['ClaimGetListResponseSchema']

  /**
   * Entities
   */

  export type Claim = Validators['ClaimSchema']
  export type ClaimSummary = Validators['ClaimSummarySchema']
  export type ClaimDetail = Validators['ClaimDetailSchema']
  export type ClaimStatus = Validators['ClaimStatusSchema']
  export type ClaimFilterFieldEnum = Validators['ClaimFilterFieldEnumSchema']

  export type ClaimFilter = Validators['ClaimFilterSchema']
  export type ClaimTermsFilter = Validators['ClaimTermsFilterSchema']
  export type ClaimRangeFilter = Validators['ClaimRangeFilterSchema']

  export type ClaimExecutionsSteps = Validators['ClaimExecutionsSteps']
}
