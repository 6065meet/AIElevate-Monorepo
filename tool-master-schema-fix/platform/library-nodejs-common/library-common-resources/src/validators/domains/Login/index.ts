import type { InferZodSchemas } from '../../utils/zod'
import {
  EntraIdConfigUpsertRequestSchema,
  EntraIdConfigUpsertResponseSchema,
  EntraIdTestStatusResponseSchema
} from './EntraIdConfig'
import {
  AuthenticationConfigSchema,
  AuthenticationMethodIdSchema,
  AuthenticationTypeParamsSchema,
  AuthenticationTypeSchema,
  EmailAuthenticationConfigPutSchema,
  EmailAuthenticationConfigSchema,
  LoginMethodErrorSchema,
  LoginMethodSchema,
  MicrosoftAuthenticationConfigPutSchema,
  MicrosoftAuthenticationConfigSchema,
  SamlAuthenticationConfigPutSchema,
  SamlAuthenticationConfigSchema
} from './entities'
import {
  LoginMethodsGetRequestSchema,
  LoginMethodsGetResponseSchema
} from './LoginMethodsGet'
import {
  MagicLinkEmailCreateRequestSchema,
  MagicLinkEmailCreateResponseSchema,
  MagicLinkEmailVerifyQuerySchema,
  MagicLinkEmailVerifyResponseSchema
} from './MagicLinkEmailCreate'
import {
  MagicLinkSettingsGetRequestSchema,
  MagicLinkSettingsGetResponseSchema
} from './MagicLinkSettingsGet'
import {
  MicrosoftAuthSettingsGetRequestSchema,
  MicrosoftAuthSettingsGetResponseSchema
} from './MicrosoftAuthSettingsGet'

export const loginDomainValidators = {
  LoginMethodsGetRequestSchema,
  LoginMethodsGetResponseSchema,

  LoginMethodSchema,
  LoginMethodErrorSchema,

  AuthenticationMethodIdSchema,
  AuthenticationTypeSchema,
  AuthenticationTypeParamsSchema,

  EntraIdConfigUpsertRequestSchema,
  EntraIdConfigUpsertResponseSchema,
  EntraIdTestStatusResponseSchema,

  MagicLinkSettingsGetRequestSchema,
  MagicLinkSettingsGetResponseSchema,

  MagicLinkEmailCreateRequestSchema,
  MagicLinkEmailCreateResponseSchema,
  MagicLinkEmailVerifyQuerySchema,
  MagicLinkEmailVerifyResponseSchema,

  MicrosoftAuthSettingsGetRequestSchema,
  MicrosoftAuthSettingsGetResponseSchema,

  AuthenticationConfigSchema,
  EmailAuthenticationConfigSchema,
  MicrosoftAuthenticationConfigSchema,
  EmailAuthenticationConfigPutSchema,
  MicrosoftAuthenticationConfigPutSchema,
  SamlAuthenticationConfigSchema,
  SamlAuthenticationConfigPutSchema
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

  export type EntraIdConfigUpsertRequest =
    Validators['EntraIdConfigUpsertRequestSchema']
  export type EntraIdConfigUpsertResponse =
    Validators['EntraIdConfigUpsertResponseSchema']
  export type EntraIdTestStatusResponse =
    Validators['EntraIdTestStatusResponseSchema']

  export type MagicLinkSettingsGetRequest =
    Validators['MagicLinkSettingsGetRequestSchema']
  export type MagicLinkSettingsGetResponse =
    Validators['MagicLinkSettingsGetResponseSchema']

  export type MagicLinkEmailCreateRequest =
    Validators['MagicLinkEmailCreateRequestSchema']
  export type MagicLinkEmailCreateResponse =
    Validators['MagicLinkEmailCreateResponseSchema']
  export type MagicLinkEmailVerifyQuery =
    Validators['MagicLinkEmailVerifyQuerySchema']
  export type MagicLinkEmailVerifyResponse =
    Validators['MagicLinkEmailVerifyResponseSchema']

  export type MicrosoftAuthSettingsGetRequest =
    Validators['MicrosoftAuthSettingsGetRequestSchema']
  export type MicrosoftAuthSettingsGetResponse =
    Validators['MicrosoftAuthSettingsGetResponseSchema']

  export type AuthenticationConfigurationUpdateRequest =
    Validators['AuthenticationConfigSchema']

  export type AuthenticationConfigurationUpdateResponse =
    Validators['AuthenticationConfigSchema']

  export type EmailAuthenticationConfig =
    Validators['EmailAuthenticationConfigSchema']
  export type MicrosoftAuthenticationConfig =
    Validators['MicrosoftAuthenticationConfigSchema']

  export type EmailAuthenticationConfigUpdate =
    Validators['EmailAuthenticationConfigPutSchema']
  export type MicrosoftAuthenticationConfigUpdate =
    Validators['MicrosoftAuthenticationConfigPutSchema']

  export type SamlAuthenticationConfig =
    Validators['SamlAuthenticationConfigSchema']
  export type SamlAuthenticationConfigUpdate =
    Validators['SamlAuthenticationConfigPutSchema']
}
