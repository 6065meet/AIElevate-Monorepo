import type { InferZodSchemas } from '../../utils/zod'
import {
  BookmarkPagingSchema,
  LimitOffsetPagingSchema,
  PagingSchema
} from '../Common/entities/pagination'
import { SortSchema } from '../Common/entities/sort'
import {
  ContractChargeFilterFieldEnumSchema,
  ContractChargeFilterOptionsRequestSchema,
  ContractChargeFilterOptionsResponseSchema
} from './ContractChargeFilterOptions'
import {
  ChargeErrorSchema,
  ChargeValueSchema,
  ChargeValueTypeEnumSchema,
  ContractChargePatchRequestSchema,
  ContractChargePatchResponseSchema,
  ContractChargesListResponseSchema,
  ErrorTypeEnumSchema
} from './ContractCharges'
import {
  ContractCreateRequestSchema,
  ContractCreateResponseSchema
} from './ContractCreate'
import { ContractDetailsGetResponseSchema } from './ContractDetailsGet'
import {
  ContractModifierPatchRequestSchema,
  ContractModifierPatchResponseSchema,
  ContractModifiersListResponseSchema,
  ModifierErrorSchema
} from './ContractModifiers'
import {
  ContractPatchRequestSchema,
  ContractPatchResponseSchema
} from './ContractPatch'
import {
  PayersGetPaginatedResponseSchema,
  PayersGetRequestSchema
} from './ContractPayersGet'
import {
  ContractProvisionPatchRequestSchema,
  ContractProvisionPatchResponseSchema,
  ContractProvisionsListResponseSchema,
  ProvisionErrorSchema
} from './ContractProvisions'
import { ContractsGetPaginatedResponseSchema } from './ContractsGet'
import { ContractTemplateGetResponseSchema } from './ContractTemplateGet'
import {
  ContractUploadCompleteResponseSchema,
  ContractUploadPartialResponseSchema,
  ContractUploadResponseSchema,
  UploadStatusEnumSchema
} from './ContractUpload'
import {
  CodeTypeEnumSchema,
  ContractInternalStatusEnumSchema,
  ContractStatusEnumSchema,
  TruePayContractSchema,
  TruePayModifierSchema,
  TruePayPayerSchema,
  TruePayProvisionSchema,
  TruePayStandardChargeEntitySchema
} from './entities'
import * as TruePayValidators from './TruePayValidators'
import { TruePayStandardChargeSchema } from './TruePayValidators'

const contractDomainValidators = {
  /** Payers */
  PayersGetRequestSchema,
  PayersGetPaginatedResponseSchema,

  /** Contract List */
  ContractsGetPaginatedResponseSchema,

  /** Contract Details */
  ContractDetailsGetResponseSchema,

  /** Contract Charges */
  ContractChargesListResponseSchema,
  ContractChargePatchRequestSchema,
  ContractChargePatchResponseSchema,
  ChargeValueSchema,
  ChargeErrorSchema,
  ChargeValueTypeEnumSchema,
  ErrorTypeEnumSchema,
  PagingSchema,
  LimitOffsetPagingSchema,
  BookmarkPagingSchema,
  SortSchema,
  ContractChargeFilterFieldEnumSchema,
  ContractChargeFilterOptionsRequestSchema,
  ContractChargeFilterOptionsResponseSchema,

  /** Contract Provisions */
  ContractProvisionsListResponseSchema,
  ContractProvisionPatchRequestSchema,
  ContractProvisionPatchResponseSchema,
  ProvisionErrorSchema,

  /** Contract Modifiers */
  ContractModifiersListResponseSchema,
  ContractModifierPatchRequestSchema,
  ContractModifierPatchResponseSchema,
  ModifierErrorSchema,

  /** Contract Template */
  ContractTemplateGetResponseSchema,

  /** Contract Creation */
  ContractCreateRequestSchema,
  ContractCreateResponseSchema,

  /** Contract Upload */
  ContractUploadResponseSchema,
  ContractUploadPartialResponseSchema,
  ContractUploadCompleteResponseSchema,
  UploadStatusEnumSchema,

  /** Contract Patch */
  ContractPatchRequestSchema,
  ContractPatchResponseSchema,

  // /** Contract Actions */
  // ContractDeactivateResponseSchema,
  // ContractPublishResponseSchema,
  // ContractDeleteResponseSchema,

  /** Entities */
  ContractInternalStatusEnumSchema,
  ContractStatusEnumSchema,
  CodeTypeEnumSchema,

  /** TruePay ES Document Schemas */
  TruePayContractSchema,
  TruePayPayerSchema,
  TruePayStandardChargeEntitySchema,
  TruePayProvisionSchema,
  TruePayModifierSchema,

  /** TruePay CMS Validators */
  TruePayStandardChargeSchema
}

export namespace ContractDomain {
  export const validators = contractDomainValidators

  type Validators = InferZodSchemas<typeof contractDomainValidators>

  export type ContractsGetPaginatedResponse =
    Validators['ContractsGetPaginatedResponseSchema']

  export type ContractDetailsGetResponse =
    Validators['ContractDetailsGetResponseSchema']

  export type PayersGetRequest = Validators['PayersGetRequestSchema']
  export type PayersGetPaginatedResponse =
    Validators['PayersGetPaginatedResponseSchema']

  /** Contract Charges */
  export type ContractChargesListResponse =
    Validators['ContractChargesListResponseSchema']
  export type ContractChargePatchRequest =
    Validators['ContractChargePatchRequestSchema']
  export type ContractChargePatchResponse =
    Validators['ContractChargePatchResponseSchema']
  export type ChargeValue = Validators['ChargeValueSchema']
  export type ChargeError = Validators['ChargeErrorSchema']
  export type ChargeValueTypeEnum = Validators['ChargeValueTypeEnumSchema']
  export type ErrorTypeEnum = Validators['ErrorTypeEnumSchema']
  export type Paging = Validators['PagingSchema']
  export type LimitOffsetPaging = Validators['LimitOffsetPagingSchema']
  export type BookmarkPaging = Validators['BookmarkPagingSchema']
  export type Sort = Validators['SortSchema']
  export type ContractChargeFilterFieldEnum =
    Validators['ContractChargeFilterFieldEnumSchema']
  export type ContractChargeFilterOptionsRequest =
    Validators['ContractChargeFilterOptionsRequestSchema']
  export type ContractChargeFilterOptionsResponse =
    Validators['ContractChargeFilterOptionsResponseSchema']

  /** Contract Provisions */
  export type ContractProvisionsListResponse =
    Validators['ContractProvisionsListResponseSchema']
  export type ContractProvisionPatchRequest =
    Validators['ContractProvisionPatchRequestSchema']
  export type ContractProvisionPatchResponse =
    Validators['ContractProvisionPatchResponseSchema']
  export type ProvisionError = Validators['ProvisionErrorSchema']

  /** Contract Modifiers */
  export type ContractModifiersListResponse =
    Validators['ContractModifiersListResponseSchema']
  export type ContractModifierPatchRequest =
    Validators['ContractModifierPatchRequestSchema']
  export type ContractModifierPatchResponse =
    Validators['ContractModifierPatchResponseSchema']
  export type ModifierError = Validators['ModifierErrorSchema']

  export type ContractTemplateGetResponse =
    Validators['ContractTemplateGetResponseSchema']

  /** Contract Creation */
  export type ContractCreateRequest = Validators['ContractCreateRequestSchema']
  export type ContractCreateResponse =
    Validators['ContractCreateResponseSchema']

  /** Contract Upload */
  export type ContractUploadResponse =
    Validators['ContractUploadResponseSchema']
  export type ContractUploadPartialResponse =
    Validators['ContractUploadPartialResponseSchema']
  export type ContractUploadCompleteResponse =
    Validators['ContractUploadCompleteResponseSchema']
  export type UploadStatusEnum = Validators['UploadStatusEnumSchema']

  /** Contract Patch */
  export type ContractPatchRequest = Validators['ContractPatchRequestSchema']
  export type ContractPatchResponse = Validators['ContractPatchResponseSchema']

  // /** Contract Actions */
  // export type ContractDeactivateResponse =
  //   Validators['ContractDeactivateResponseSchema']
  // export type ContractPublishResponse =
  //   Validators['ContractPublishResponseSchema']
  // export type ContractDeleteResponse =
  //   Validators['ContractDeleteResponseSchema']

  /** Entities */
  export type ContractInternalStatusEnum =
    Validators['ContractInternalStatusEnumSchema']
  export type ContractStatusEnum = Validators['ContractStatusEnumSchema']
  export type CodeTypeEnum = Validators['CodeTypeEnumSchema']

  /** TruePay ES Document Types */
  export type TruePayContract = Validators['TruePayContractSchema']
  export type Payer = TruePayPayer
  export type TruePayPayer = Validators['TruePayPayerSchema']
  export type TruePayStandardChargeEntity =
    Validators['TruePayStandardChargeEntitySchema']
  export type TruePayProvision = Validators['TruePayProvisionSchema']
  export type TruePayModifier = Validators['TruePayModifierSchema']

  /** TruePay CMS Validators (types) */
  export type TruePayStandardCharge = Validators['TruePayStandardChargeSchema']

  /** TruePay Validators (with CMS conditional validations) */
  export const cmsValidators = TruePayValidators
}
