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
  AmountUnitEnumSchema,
  ChargeErrorSchema,
  ChargeValueSchema,
  ChargeValueTypeEnumSchema,
  CodeTypeEnumSchema,
  ContractChargePatchRequestSchema,
  ContractChargePatchResponseSchema,
  ContractChargeSchema,
  ContractChargeSortSchema,
  ContractChargesListRequestSchema,
  ContractChargesListResponseSchema,
  ErrorTypeEnumSchema,
  SortableChargeFieldEnumSchema
} from './ContractCharges'
import {
  ContractCreateRequestSchema,
  ContractCreateResponseSchema
} from './ContractCreate'
import {
  ContractDetailsGetRequestSchema,
  ContractDetailsGetResponseSchema
} from './ContractDetailsGet'
import {
  ContractModifierPatchRequestSchema,
  ContractModifierPatchResponseSchema,
  ContractModifierSchema,
  ContractModifiersListRequestSchema,
  ContractModifiersListResponseSchema,
  ModifierErrorSchema
} from './ContractModifiers'
import {
  ContractPatchRequestSchema,
  ContractPatchResponseSchema
} from './ContractPatch'
import {
  PayerSchema,
  PayersGetPaginatedResponseSchema,
  PayersGetRequestSchema,
  PayersGetResponseSchema
} from './ContractPayersGet'
import {
  ContractProvisionPatchRequestSchema,
  ContractProvisionPatchResponseSchema,
  ContractProvisionSchema,
  ContractProvisionsListRequestSchema,
  ContractProvisionsListResponseSchema,
  PlanTypeEnumSchema,
  ProvisionErrorSchema
} from './ContractProvisions'
import {
  ContractsGetPaginatedResponseSchema,
  ContractsGetRequestSchema,
  ContractsGetResponseSchema
} from './ContractsGet'
import { ContractTemplateGetResponseSchema } from './ContractTemplateGet'
import {
  ContractUploadCompleteResponseSchema,
  ContractUploadPartialResponseSchema,
  ContractUploadResponseSchema,
  UploadStatusEnumSchema
} from './ContractUpload'
import {
  ContractInternalStatusEnumSchema,
  ContractSchema,
  ContractStatusEnumSchema,
  TruePayContractSchema,
  TruePayModifierSchema,
  TruePayPayerSchema,
  TruePayProvisionSchema,
  TruePayStandardChargeEntitySchema
} from './entities'
import * as TruePayMappers from './TruePayMappers'
import * as TruePayValidators from './TruePayValidators'
import { TruePayStandardChargeSchema } from './TruePayValidators'

const contractDomainValidators = {
  /** Payers */
  PayersGetRequestSchema,
  PayersGetResponseSchema,
  PayersGetPaginatedResponseSchema,

  /** Contract List */
  ContractsGetRequestSchema,
  ContractsGetResponseSchema,
  ContractsGetPaginatedResponseSchema,

  /** Contract Details */
  ContractDetailsGetRequestSchema,
  ContractDetailsGetResponseSchema,

  /** Contract Charges */
  ContractChargesListRequestSchema,
  ContractChargesListResponseSchema,
  ContractChargeSchema,
  ContractChargePatchRequestSchema,
  ContractChargePatchResponseSchema,
  ChargeValueSchema,
  ChargeErrorSchema,
  AmountUnitEnumSchema,
  CodeTypeEnumSchema,
  ChargeValueTypeEnumSchema,
  ErrorTypeEnumSchema,
  SortableChargeFieldEnumSchema,
  ContractChargeSortSchema,
  PagingSchema,
  LimitOffsetPagingSchema,
  BookmarkPagingSchema,
  SortSchema,
  ContractChargeFilterFieldEnumSchema,
  ContractChargeFilterOptionsRequestSchema,
  ContractChargeFilterOptionsResponseSchema,

  /** Contract Provisions */
  ContractProvisionsListRequestSchema,
  ContractProvisionsListResponseSchema,
  ContractProvisionSchema,
  ContractProvisionPatchRequestSchema,
  ContractProvisionPatchResponseSchema,
  ProvisionErrorSchema,
  PlanTypeEnumSchema,

  /** Contract Modifiers */
  ContractModifiersListRequestSchema,
  ContractModifiersListResponseSchema,
  ContractModifierSchema,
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
  PayerSchema,
  ContractSchema,
  ContractStatusEnumSchema,
  ContractInternalStatusEnumSchema,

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

  export type ContractsGetRequest = Validators['ContractsGetRequestSchema']
  export type ContractsGetResponse = Validators['ContractsGetResponseSchema']
  export type ContractsGetPaginatedResponse =
    Validators['ContractsGetPaginatedResponseSchema']

  export type ContractDetailsGetRequest =
    Validators['ContractDetailsGetRequestSchema']
  export type ContractDetailsGetResponse =
    Validators['ContractDetailsGetResponseSchema']

  export type PayersGetRequest = Validators['PayersGetRequestSchema']
  export type PayersGetResponse = Validators['PayersGetResponseSchema']
  export type PayersGetPaginatedResponse =
    Validators['PayersGetPaginatedResponseSchema']

  /** Contract Charges */
  export type ContractChargesListRequest =
    Validators['ContractChargesListRequestSchema']
  export type ContractChargesListResponse =
    Validators['ContractChargesListResponseSchema']
  export type ContractCharge = Validators['ContractChargeSchema']
  export type ContractChargePatchRequest =
    Validators['ContractChargePatchRequestSchema']
  export type ContractChargePatchResponse =
    Validators['ContractChargePatchResponseSchema']
  export type ChargeValue = Validators['ChargeValueSchema']
  export type ChargeError = Validators['ChargeErrorSchema']
  export type AmountUnitEnum = Validators['AmountUnitEnumSchema']
  export type CodeTypeEnum = Validators['CodeTypeEnumSchema']
  export type ChargeValueTypeEnum = Validators['ChargeValueTypeEnumSchema']
  export type ErrorTypeEnum = Validators['ErrorTypeEnumSchema']
  export type SortableChargeFieldEnum =
    Validators['SortableChargeFieldEnumSchema']
  export type ContractChargeSort = Validators['ContractChargeSortSchema']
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
  export type ContractProvisionsListRequest =
    Validators['ContractProvisionsListRequestSchema']
  export type ContractProvisionsListResponse =
    Validators['ContractProvisionsListResponseSchema']
  export type ContractProvision = Validators['ContractProvisionSchema']
  export type ContractProvisionPatchRequest =
    Validators['ContractProvisionPatchRequestSchema']
  export type ContractProvisionPatchResponse =
    Validators['ContractProvisionPatchResponseSchema']
  export type ProvisionError = Validators['ProvisionErrorSchema']
  export type PlanTypeEnum = Validators['PlanTypeEnumSchema']

  /** Contract Modifiers */
  export type ContractModifiersListRequest =
    Validators['ContractModifiersListRequestSchema']
  export type ContractModifiersListResponse =
    Validators['ContractModifiersListResponseSchema']
  export type ContractModifier = Validators['ContractModifierSchema']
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
  export type Payer = Validators['PayerSchema']
  export type Contract = Validators['ContractSchema']
  export type ContractStatusEnum = Validators['ContractStatusEnumSchema']
  export type ContractInternalStatusEnum =
    Validators['ContractInternalStatusEnumSchema']

  /** TruePay ES Document Types */
  export type TruePayContract = Validators['TruePayContractSchema']
  export type TruePayPayer = Validators['TruePayPayerSchema']
  export type TruePayStandardChargeEntity =
    Validators['TruePayStandardChargeEntitySchema']
  export type TruePayProvision = Validators['TruePayProvisionSchema']
  export type TruePayModifier = Validators['TruePayModifierSchema']

  /** TruePay CMS Validators (types) */
  export type TruePayStandardCharge = Validators['TruePayStandardChargeSchema']

  /** TruePay Mappers */
  export const mappers = TruePayMappers

  /** TruePay Validators (with CMS conditional validations) */
  export const cmsValidators = TruePayValidators
}
