import type { InferZodSchemas } from '../../utils/zod'
import {
  AuthenticationConfigSchema,
  AuthenticationMethodIdSchema,
  AuthenticationTypeParamsSchema,
  AuthenticationTypeSchema,
  LoginMethodErrorSchema,
  LoginMethodSchema
} from './entities'
import {
  LoginMethodsGetRequestSchema,
  LoginMethodsGetResponseSchema
} from './LoginMethodsGet'
import {
  MagicLinkEmailCreateRequestSchema,
  MagicLinkEmailCreateResponseSchema,
  MagicLinkEmailVerifyResponseSchema
} from './MagicLinkEmailCreate'
import {
  MagicLinkSettingsGetRequestSchema,
  MagicLinkSettingsGetResponseSchema
} from './MagicLinkSettingsGet'
import {
  MicrosoftAuthSettingsGetRequestSchema,
  MicrosoftAuthSettingsGetResponseSchema,
  MicrosoftGrantAccessRequestSchema,
  MicrosoftGrantAccessResponseSchema
} from './MicrosoftAuthSettingsGet'

export const loginDomainValidators = {
  LoginMethodsGetRequestSchema,
  LoginMethodsGetResponseSchema,

  LoginMethodSchema,
  LoginMethodErrorSchema,

  AuthenticationMethodIdSchema,
  AuthenticationTypeSchema,
  AuthenticationTypeParamsSchema,

  MagicLinkSettingsGetRequestSchema,
  MagicLinkSettingsGetResponseSchema,

  MagicLinkEmailCreateRequestSchema,
  MagicLinkEmailCreateResponseSchema,
  MagicLinkEmailVerifyResponseSchema,

  MicrosoftAuthSettingsGetRequestSchema,
  MicrosoftAuthSettingsGetResponseSchema,

  MicrosoftGrantAccessRequestSchema,
  MicrosoftGrantAccessResponseSchema,

  AuthenticationConfigSchema
}

export namespace LoginDomain {
  export const validators = loginDomainValidators

  type Validators = InferZodSchemas<typeof loginDomainValidators>

  export type LoginMethodsGetRequest =
    Validators['LoginMethodsGetRequestSchema']
  export type LoginMethodsGetResponse =
    Validators['LoginMethodsGetResponseSchema']

  export type LoginMethod = Validators['LoginMethodSchema']
  export type LoginMethodError = Validators['LoginMethodErrorSchema']

  export type AuthenticationMethodId =
    Validators['AuthenticationMethodIdSchema']
  export type AuthenticationType = Validators['AuthenticationTypeSchema']
  export type AuthenticationAvailableType =
    Validators['AuthenticationTypeParamsSchema']

  export type MagicLinkSettingsGetRequest =
    Validators['MagicLinkSettingsGetRequestSchema']
  export type MagicLinkSettingsGetResponse =
    Validators['MagicLinkSettingsGetResponseSchema']

  export type MagicLinkEmailCreateRequest =
    Validators['MagicLinkEmailCreateRequestSchema']
  export type MagicLinkEmailCreateResponse =
    Validators['MagicLinkEmailCreateResponseSchema']
  export type MagicLinkEmailVerifyResponse =
    Validators['MagicLinkEmailVerifyResponseSchema']

  export type MicrosoftAuthSettingsGetRequest =
    Validators['MicrosoftAuthSettingsGetRequestSchema']
  export type MicrosoftAuthSettingsGetResponse =
    Validators['MicrosoftAuthSettingsGetResponseSchema']

  export type MicrosoftGrantAccessRequest =
    Validators['MicrosoftGrantAccessRequestSchema']
  export type MicrosoftGrantAccessResponse =
    Validators['MicrosoftGrantAccessResponseSchema']

  export type AuthenticationConfigurationUpdateRequest =
    Validators['AuthenticationConfigSchema']

  export type AuthenticationConfigurationUpdateResponse =
    Validators['AuthenticationConfigSchema']
}
