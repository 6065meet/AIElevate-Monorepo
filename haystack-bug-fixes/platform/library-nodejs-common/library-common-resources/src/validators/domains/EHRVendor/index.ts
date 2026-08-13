import type { InferZodSchemas } from '../../utils/zod'
import {
  EHRVendorsListGetRequestSchema,
  EHRVendorsListGetResponseSchema
} from './EHRVendorGet'
import { EHRVendorSchema } from './entities'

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
