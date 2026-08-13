import type { InferZodSchemas } from '../../utils/zod'
import {
  EHRVendorsListGetRequestSchema,
  EHRVendorsListGetResponseSchema
} from './EHRVendorGet'
import { EHRVendorSchema } from './entities'

export type {
  RequiredApiAuthType,
  RequiredConnectionType
} from './requirements'
export {
  EHR_VENDOR_REQUIRED_API_AUTH_TYPES,
  EHR_VENDOR_REQUIRED_CONNECTION_TYPES,
  EHR_VENDORS_UNSUPPORTED_FOR_AI_NOTE_WORKFLOWS,
  getMissingRequiredConnectionTypes,
  getRequiredApiAuthType,
  getRequiredConnectionTypes,
  REQUIRED_API_AUTH_TYPE_LABELS,
  vendorRequiresApiConnection,
  vendorRequiresDatabase,
  vendorRequiresFileShare,
  vendorSupportsAiNoteWorkflows
} from './requirements'

export const ehrVendorValidators = {
  EHRVendorsListGetRequestSchema,
  EHRVendorsListGetResponseSchema,

  EHRVendorSchema
}

export namespace EHRVendorDomain {
  export const validators = ehrVendorValidators

  type Validators = InferZodSchemas<typeof ehrVendorValidators>

  export type EHRVendorsListGetRequest =
    Validators['EHRVendorsListGetRequestSchema']
  export type EHRVendorsListGetResponse =
    Validators['EHRVendorsListGetResponseSchema']

  export type EHRVendor = Validators['EHRVendorSchema']
}
