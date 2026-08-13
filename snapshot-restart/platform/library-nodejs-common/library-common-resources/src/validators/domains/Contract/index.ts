import type { InferZodSchemas } from '../../utils/zod'
import {
  ContractDetailsGetParamsSchema,
  ContractDetailsGetResponseSchema
} from './ContractDetailsGet'
import { ContractModifierParamsSchema } from './ContractModifierParams'
import { ContractModifierDeleteResponseSchema } from './ContractModifiersDelete'
import {
  ContractModifierDistinctFieldEnumSchema,
  ContractModifierFieldMapping,
  ContractModifiersDistinctFieldValuesParamsSchema,
  ContractModifiersGetListParamsSchema,
  ContractModifiersGetParamsSchema,
  ContractModifiersGetResponseSchema
} from './ContractModifiersGet'
import { ContractModifierPostRequestSchema } from './ContractModifiersPost'
import { ContractModifierPutRequestSchema } from './ContractModifiersPut'
import { ContractProvisionParamsSchema } from './ContractProvisionParams'
import { ContractProvisionDeleteResponseSchema } from './ContractProvisionsDelete'
import {
  ContractProvisionDistinctFieldEnumSchema,
  ContractProvisionFieldMapping,
  ContractProvisionsDistinctFieldValuesParamsSchema,
  ContractProvisionsGetListParamsSchema,
  ContractProvisionsGetParamsSchema,
  ContractProvisionsGetResponseSchema
} from './ContractProvisionsGet'
import { ContractProvisionPostRequestSchema } from './ContractProvisionsPost'
import { ContractProvisionPutRequestSchema } from './ContractProvisionsPut'
import { ContractStandardChargeDeleteResponseSchema } from './ContractStandardChargesDelete'
import {
  ContractChargeFieldMapping,
  ContractStandardChargeDistinctFieldEnumSchema,
  ContractStandardChargesDistinctFieldValuesParamsSchema,
  ContractStandardChargesGetListParamsSchema,
  ContractStandardChargesGetParamsSchema,
  ContractStandardChargesGetResponseSchema
} from './ContractStandardChargesGet'
import { ContractStandardChargePostRequestSchema } from './ContractStandardChargesPost'
import { ContractStandardChargePutRequestSchema } from './ContractStandardChargesPut'
import { ContractDeleteResponseSchema } from './ContractsDelete'
import {
  ContractFieldMapping,
  ContractFieldsMetadata,
  ContractsGetListParamsSchema,
  ContractsGetResponseSchema
} from './ContractsGet'
import { ContractsPostRequestSchema } from './ContractsPost'
import {
  ContractsPutRequestSchema,
  ContractsStatusParamsSchema
} from './ContractsPut'
import { ContractTemplateGetResponseSchema } from './ContractTemplateGet'
import {
  ContractUploadCompleteResponseSchema,
  ContractUploadPartialResponseSchema,
  ContractUploadProgressSchema,
  ContractUploadResponseSchema,
  ContractUploadResultSchema,
  ContractUploadSSECompleteSchema,
  ContractUploadSSEConnectedSchema,
  ContractUploadSSEErrorSchema,
  ContractUploadSSEMessageSchema,
  ContractUploadSSEProgressSchema,
  UploadProgressStatusEnumSchema,
  UploadStatusEnumSchema
} from './ContractUpload'
import {
  ContractCodeTypeEnumSchema,
  ContractDrugTypeOfMeasurementEnumSchema,
  ContractMethodologyEnumSchema,
  ContractPlanTypeEnumSchema,
  ContractSchema,
  ContractSettingEnumSchema,
  ContractStatusEnumSchema
} from './entities/contracts'
import { ContractModifierSchema } from './entities/modifiers'
import { PayerSchema } from './entities/payers'
import { ContractProvisionSchema } from './entities/provisions'
import {
  ContractStandardChargeParamsSchema,
  ContractStandardChargeSchema
} from './entities/standardCharges'
import { PayerGetParamsSchema, PayerGetResponseSchema } from './PayerGet'
import {
  PayerFieldMapping,
  PayersGetListParamsSchema,
  PayersGetResponseSchema
} from './PayersGet'

export { ContractFieldMapping, ContractFieldsMetadata }
export { ContractChargeFieldMapping }
export { ContractProvisionFieldMapping }
export { ContractModifierFieldMapping }
export { PayerFieldMapping }

const contractDomainValidators = {
  /** Contracts */

  ContractsGetListParamsSchema,
  ContractsGetResponseSchema,
  ContractSchema,
  ContractCodeTypeEnumSchema,
  ContractDrugTypeOfMeasurementEnumSchema,
  ContractMethodologyEnumSchema,
  ContractPlanTypeEnumSchema,
  ContractSettingEnumSchema,
  ContractStatusEnumSchema,
  ContractsStatusParamsSchema,
  ContractsPutRequestSchema,
  ContractsPostRequestSchema,
  ContractDeleteResponseSchema,

  /** Contract Details */

  ContractDetailsGetResponseSchema,
  ContractDetailsGetParamsSchema,

  /** Contracts Modifiers */

  ContractModifiersGetListParamsSchema,
  ContractModifiersGetParamsSchema,
  ContractModifiersGetResponseSchema,
  ContractModifierSchema,
  ContractModifierDistinctFieldEnumSchema,
  ContractModifierParamsSchema,
  ContractModifierPostRequestSchema,
  ContractModifierPutRequestSchema,
  ContractModifierDeleteResponseSchema,
  ContractModifiersDistinctFieldValuesParamsSchema,

  /** Contracts Provisions */

  ContractProvisionsGetListParamsSchema,
  ContractProvisionsGetParamsSchema,
  ContractProvisionsGetResponseSchema,
  ContractProvisionSchema,
  ContractProvisionDistinctFieldEnumSchema,
  ContractProvisionsDistinctFieldValuesParamsSchema,
  ContractProvisionParamsSchema,
  ContractProvisionPostRequestSchema,
  ContractProvisionPutRequestSchema,
  ContractProvisionDeleteResponseSchema,

  /** Contract Standard Charges */

  ContractStandardChargesGetListParamsSchema,
  ContractStandardChargesGetParamsSchema,
  ContractStandardChargesGetResponseSchema,
  ContractStandardChargeSchema,
  ContractStandardChargeParamsSchema,
  ContractStandardChargePostRequestSchema,
  ContractStandardChargePutRequestSchema,
  ContractStandardChargeDeleteResponseSchema,
  ContractStandardChargeDistinctFieldEnumSchema,
  ContractStandardChargesDistinctFieldValuesParamsSchema,

  /** Payers */

  PayersGetListParamsSchema,
  PayersGetResponseSchema,
  PayerGetParamsSchema,
  PayerGetResponseSchema,
  PayerSchema,

  /** Contract Template */

  ContractTemplateGetResponseSchema,

  /** Contract Upload */

  ContractUploadResponseSchema,
  ContractUploadPartialResponseSchema,
  ContractUploadCompleteResponseSchema,
  UploadStatusEnumSchema,
  ContractUploadProgressSchema,
  ContractUploadResultSchema,
  UploadProgressStatusEnumSchema,

  /** Contract Upload SSE Messages */

  ContractUploadSSEMessageSchema,
  ContractUploadSSEConnectedSchema,
  ContractUploadSSEProgressSchema,
  ContractUploadSSECompleteSchema,
  ContractUploadSSEErrorSchema
}

export namespace ContractDomain {
  export const validators = contractDomainValidators

  type Validators = InferZodSchemas<typeof contractDomainValidators>

  /** Contracts */

  export type ContractsGetListParams =
    Validators['ContractsGetListParamsSchema']
  export type ContractsGetResponse = Validators['ContractsGetResponseSchema']
  export type Contract = Validators['ContractSchema']
  export type ContractCodeTypeEnum = Validators['ContractCodeTypeEnumSchema']
  export type ContractDrugTypeOfMeasurementEnum =
    Validators['ContractDrugTypeOfMeasurementEnumSchema']
  export type ContractMethodologyEnum =
    Validators['ContractMethodologyEnumSchema']
  export type ContractPlanTypeEnum = Validators['ContractPlanTypeEnumSchema']
  export type ContractSettingEnum = Validators['ContractSettingEnumSchema']
  export type ContractStatusEnum = Validators['ContractStatusEnumSchema']
  export type ContractsStatusParams = Validators['ContractsStatusParamsSchema']
  export type ContractsPostRequest = Validators['ContractsPostRequestSchema']
  export type ContractDeleteResponse =
    Validators['ContractDeleteResponseSchema']
  export type ContractsPutRequest = Validators['ContractsPutRequestSchema']

  /** Contract details */

  export type ContractDetailsGetResponse =
    Validators['ContractDetailsGetResponseSchema']
  export type ContractDetailsGetParams =
    Validators['ContractDetailsGetParamsSchema']

  /* Contracts Modifiers */

  export type ContractModifiersGetListParams =
    Validators['ContractModifiersGetListParamsSchema']
  export type ContractModifiersGetParams =
    Validators['ContractModifiersGetParamsSchema']
  export type ContractModifiersGetResponse =
    Validators['ContractModifiersGetResponseSchema']
  export type ContractModifier = Validators['ContractModifierSchema']
  export type ContractModifierDistinctFieldEnum =
    Validators['ContractModifierDistinctFieldEnumSchema']
  export type ContractModifierParams =
    Validators['ContractModifierParamsSchema']
  export type ContractModifierPostRequest =
    Validators['ContractModifierPostRequestSchema']
  export type ContractModifierPutRequest =
    Validators['ContractModifierPutRequestSchema']
  export type ContractModifierDeleteResponse =
    Validators['ContractModifierDeleteResponseSchema']
  export type ContractModifiersDistinctFieldValuesParams =
    Validators['ContractModifiersDistinctFieldValuesParamsSchema']

  /* Contracts Provisions */

  export type ContractProvisionsGetListParams =
    Validators['ContractProvisionsGetListParamsSchema']
  export type ContractProvisionsGetParams =
    Validators['ContractProvisionsGetParamsSchema']
  export type ContractProvisionsGetResponse =
    Validators['ContractProvisionsGetResponseSchema']
  export type ContractProvision = Validators['ContractProvisionSchema']
  export type ContractProvisionDistinctFieldEnum =
    Validators['ContractProvisionDistinctFieldEnumSchema']
  export type ContractProvisionsDistinctFieldValuesParams =
    Validators['ContractProvisionsDistinctFieldValuesParamsSchema']
  export type ContractProvisionParams =
    Validators['ContractProvisionParamsSchema']
  export type ContractProvisionPostRequest =
    Validators['ContractProvisionPostRequestSchema']
  export type ContractProvisionPutRequest =
    Validators['ContractProvisionPutRequestSchema']
  export type ContractProvisionDeleteResponse =
    Validators['ContractProvisionDeleteResponseSchema']

  /* Contracts Standard Charges */

  export type ContractStandardChargesGetListParams =
    Validators['ContractStandardChargesGetListParamsSchema']
  export type ContractStandardChargesGetParams =
    Validators['ContractStandardChargesGetParamsSchema']
  export type ContractStandardChargesGetResponse =
    Validators['ContractStandardChargesGetResponseSchema']
  export type ContractStandardCharge =
    Validators['ContractStandardChargeSchema']
  export type ContractStandardChargeParams =
    Validators['ContractStandardChargeParamsSchema']
  export type ContractStandardChargePostRequest =
    Validators['ContractStandardChargePostRequestSchema']
  export type ContractStandardChargePutRequest =
    Validators['ContractStandardChargePutRequestSchema']
  export type ContractStandardChargeDeleteResponse =
    Validators['ContractStandardChargeDeleteResponseSchema']
  export type ContractStandardChargeDistinctFieldEnum =
    Validators['ContractStandardChargeDistinctFieldEnumSchema']
  export type ContractStandardChargesDistinctFieldValuesParams =
    Validators['ContractStandardChargesDistinctFieldValuesParamsSchema']

  /* Payers */

  export type PayersGetListParams = Validators['PayersGetListParamsSchema']
  export type PayersGetResponse = Validators['PayersGetResponseSchema']
  export type PayerGetParams = Validators['PayerGetParamsSchema']
  export type PayerGetResponse = Validators['PayerGetResponseSchema']
  export type Payer = Validators['PayerSchema']

  /** Contract Template */

  export type ContractTemplateGetResponse =
    Validators['ContractTemplateGetResponseSchema']

  /** Contract Upload */

  export type ContractUploadResponse =
    Validators['ContractUploadResponseSchema']
  export type ContractUploadPartialResponse =
    Validators['ContractUploadPartialResponseSchema']
  export type ContractUploadCompleteResponse =
    Validators['ContractUploadCompleteResponseSchema']
  export type UploadStatusEnum = Validators['UploadStatusEnumSchema']
  export type ContractUploadProgress =
    Validators['ContractUploadProgressSchema']
  export type ContractUploadResult = Validators['ContractUploadResultSchema']
  export type UploadProgressStatusEnum =
    Validators['UploadProgressStatusEnumSchema']

  /** Contract Upload SSE Messages */

  export type ContractUploadSSEMessage =
    Validators['ContractUploadSSEMessageSchema']
  export type ContractUploadSSEConnected =
    Validators['ContractUploadSSEConnectedSchema']
  export type ContractUploadSSEProgress =
    Validators['ContractUploadSSEProgressSchema']
  export type ContractUploadSSEComplete =
    Validators['ContractUploadSSECompleteSchema']
  export type ContractUploadSSEError =
    Validators['ContractUploadSSEErrorSchema']
}
