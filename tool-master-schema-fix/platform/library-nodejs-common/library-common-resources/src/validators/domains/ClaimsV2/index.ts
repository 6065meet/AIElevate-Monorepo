import type { InferZodSchemas } from '../../utils/zod'
import {
  ClaimsV2ClaimFileDownloadRequestSchema,
  ClaimsV2ClaimFileDownloadResponseSchema,
  ClaimsV2ClaimFileSchema,
  ClaimsV2ClaimFilesGetRequestSchema,
  ClaimsV2ClaimFilesGetResponseSchema
} from './ClaimsV2Files'
import { ClaimsV2ClaimFileTypeSchema } from './ClaimsV2FileTypes'
import {
  ClaimsV2AppealStatusSchema,
  ClaimsV2FieldMapping,
  ClaimsV2FieldsMetadata,
  ClaimsV2FilterFieldsEnumSchema,
  ClaimsV2GetListParamsSchema,
  ClaimsV2GetListResponseSchema,
  ClaimsV2GetRequestSchema,
  ClaimsV2GetResponseSchema,
  ClaimsV2ListItemSchema,
  ClaimsV2PresetTagSchema,
  ClaimsV2SortFieldsEnumSchema
} from './ClaimsV2List'
import {
  resolveClaimAppealDeadline,
  resolveClaimAppealStatus,
  resolveClaimContractId,
  resolveClaimContractName,
  resolveClaimDeniedServicesCount,
  resolveClaimPotentialAmount,
  resolveClaimServicesCount
} from './claimComputedFields'

export { ClaimsV2FieldMapping, ClaimsV2FieldsMetadata }
export type { ClaimsV2DistinctField } from './ClaimsV2List'

export const claimsV2DomainValidators = {
  ClaimsV2GetListParamsSchema,
  ClaimsV2GetListResponseSchema,
  ClaimsV2GetRequestSchema,
  ClaimsV2GetResponseSchema,
  ClaimsV2ClaimFilesGetRequestSchema,
  ClaimsV2ClaimFilesGetResponseSchema,
  ClaimsV2ClaimFileDownloadRequestSchema,
  ClaimsV2ClaimFileDownloadResponseSchema,

  ClaimsV2ListItemSchema,
  ClaimsV2AppealStatusSchema,
  ClaimsV2PresetTagSchema,
  ClaimsV2ClaimFileSchema,
  ClaimsV2ClaimFileTypeSchema,
  ClaimsV2FilterFieldsEnumSchema,
  ClaimsV2SortFieldsEnumSchema,
  ClaimsV2FieldsMetadata
}

/**
 * Shared derivations for the claim "summary"/computed fields, used by both the
 * API list mapper and the web claim-detail entity so the two never drift. See
 * {@link ./claimComputedFields}.
 */
export const claimComputedFields = {
  resolveClaimAppealStatus,
  resolveClaimAppealDeadline,
  resolveClaimContractId,
  resolveClaimContractName,
  resolveClaimDeniedServicesCount,
  resolveClaimServicesCount,
  resolveClaimPotentialAmount
}

export namespace ClaimsV2Domain {
  export const validators = claimsV2DomainValidators

  export const computedFields = claimComputedFields

  type Validators = InferZodSchemas<typeof claimsV2DomainValidators>

  export type ClaimsV2GetListParams = Validators['ClaimsV2GetListParamsSchema']
  export type ClaimsV2GetListResponse =
    Validators['ClaimsV2GetListResponseSchema']

  export type ClaimsV2GetRequest = Validators['ClaimsV2GetRequestSchema']
  export type ClaimsV2GetResponse = Validators['ClaimsV2GetResponseSchema']
  export type ClaimsV2ClaimFilesGetRequest =
    Validators['ClaimsV2ClaimFilesGetRequestSchema']
  export type ClaimsV2ClaimFilesGetResponse =
    Validators['ClaimsV2ClaimFilesGetResponseSchema']
  export type ClaimsV2ClaimFileDownloadRequest =
    Validators['ClaimsV2ClaimFileDownloadRequestSchema']
  export type ClaimsV2ClaimFileDownloadResponse =
    Validators['ClaimsV2ClaimFileDownloadResponseSchema']

  export type ClaimsV2ListItem = Validators['ClaimsV2ListItemSchema']
  export type ClaimsV2AppealStatus = Validators['ClaimsV2AppealStatusSchema']
  export type ClaimsV2PresetTag = Validators['ClaimsV2PresetTagSchema']
  export type ClaimsV2ClaimFile = Validators['ClaimsV2ClaimFileSchema']
  export type ClaimsV2ClaimFileType = Validators['ClaimsV2ClaimFileTypeSchema']
  export type ClaimsV2FilterField = Validators['ClaimsV2FilterFieldsEnumSchema']
  export type ClaimsV2SortField = Validators['ClaimsV2SortFieldsEnumSchema']
}
