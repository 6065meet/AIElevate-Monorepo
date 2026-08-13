import type { InferZodSchemas } from '../../utils/zod'
import { SecuritySettingsSchema } from './entities'
import {
  SecuritySettingsCreateRequestSchema,
  SecuritySettingsCreateResponseSchema
} from './SecuritySettingsCreate'
import {
  SecuritySettingsGetRequestSchema,
  SecuritySettingsGetResponseSchema
} from './SecuritySettingsGet'

export const securitySettingsDomainValidators = {
  SecuritySettingsGetRequestSchema,
  SecuritySettingsGetResponseSchema,

  SecuritySettingsCreateRequestSchema,
  SecuritySettingsCreateResponseSchema,

  SecuritySettingsSchema
}

export namespace SecuritySettingsDomain {
  export const validators = securitySettingsDomainValidators

  type Validators = InferZodSchemas<typeof securitySettingsDomainValidators>

  export type SecuritySettingsGetRequest =
    Validators['SecuritySettingsGetRequestSchema']
  export type SecuritySettingsGetResponse =
    Validators['SecuritySettingsGetResponseSchema']

  export type SecuritySettingsCreateRequest =
    Validators['SecuritySettingsCreateRequestSchema']
  export type SecuritySettingsCreateResponse =
    Validators['SecuritySettingsCreateResponseSchema']

  export type SecuritySettings = Validators['SecuritySettingsSchema']
}
