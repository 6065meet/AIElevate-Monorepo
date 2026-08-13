import { z } from 'zod'
import { Schemas } from '@/library-common-resources/schemas'

// ─── Base schemas (from generated ES models) ──────────────────────

/** Full identity provider document from ES. */
export const SamlIdentityProviderSchema =
  Schemas.validators.samlIdentityProvider

/** Profile shape reused from authentications/entities/profile.json */
export const SamlProfileSchema = Schemas.validators.profile

// ─── API payload schemas ──────────────────────────────────────────

/** Fields accepted when creating a new IdP. */
export const CreateIdentityProviderPayloadSchema = z.object({
  name: z.string().min(1),
  enabled: z.boolean().optional().default(true),
  entity_id: z.string().min(1),
  sso_url: z.string().min(1),
  slo_url: z.string().nullable().optional(),
  certificate: z.string().min(1),
  certificate_expires_at: z.string().nullable().optional(),
  ca_certificate: z.string().nullable().optional(),
  role_overrides_enabled: z.boolean().optional(),
  profiles: z.array(SamlProfileSchema).optional(),
  default_role_id: z.string().nullable().optional()
})

/** Fields accepted when updating an IdP (all optional). */
export const UpdateIdentityProviderPayloadSchema =
  CreateIdentityProviderPayloadSchema.partial()

/** Payload for updating SAML-specific SP settings. */
export const UpdateSpConfigurationPayloadSchema = z.object({
  active: z.boolean().optional(),
  signup_enabled: z.boolean().optional(),
  activate_new_account: z.boolean().optional(),
  auto_login: z.boolean().optional(),
  profiles: z.array(SamlProfileSchema).optional(),
  default_role_id: z.string().optional(),
  sign_outgoing_requests: z.boolean().optional(),
  sp_entity_id: z.string().optional()
})

/** Payload for importing IdP metadata from a URL. */
export const ImportMetadataUrlPayloadSchema = z.object({
  metadata_url: z.string().url()
})

/** Payload for importing IdP metadata from raw XML. */
export const ImportMetadataFilePayloadSchema = z.object({
  metadata_xml: z.string().min(1)
})

/** Result of parsing an IdP's metadata XML (preview before save). */
export const ImportMetadataResultSchema = z.object({
  entity_id: z.string(),
  sso_url: z.string(),
  slo_url: z.string().nullable(),
  certificate: z.string()
})

// ─── Test connection schemas ──────────────────────────────────────

/** Payload sent to start a SAML connection test (unsaved IdP config). */
export const SamlTestConfigSchema = z.object({
  entity_id: z.string().min(1),
  sso_url: z.string().min(1),
  certificate: z.string().min(1),
  slo_url: z.string().nullable().optional()
})

/** Response from the test status poll endpoint. */
export const SamlTestStatusResponseSchema = z.object({
  status: z.enum(['pending', 'success', 'error']),
  message: z.string().optional(),
  loginEmail: z.string().email().optional()
})

export const SamlTestStartResponseSchema = z.object({
  redirectUrl: z.string(),
  testId: z.string().uuid()
})

export const SamlTestIdSchema = z.object({
  testId: z.string().uuid()
})

/** Full SAML configuration response (SP settings + all IdPs). */
export const SamlConfigurationSchema = z.object({
  // From authentication_configurations (id: "saml")
  active: z.boolean(),
  signup_enabled: z.boolean(),
  activate_new_account: z.boolean(),
  auto_login: z.boolean(),
  name: z.string(),
  sortId: z.number(),
  profiles: z.array(SamlProfileSchema),
  default_role_id: z.string(),
  // SAML-specific SP fields
  sign_outgoing_requests: z.boolean(),
  sp_entity_id: z.string(),
  sp_public_certificate: z.string().nullable(),
  server_url: z.string(),
  acs_url: z.string(),
  metadata_url: z.string(),
  // Identity providers
  identity_providers: z.array(SamlIdentityProviderSchema)
})

// ─── Derived TypeScript types ─────────────────────────────────────

export type SamlIdentityProvider = z.infer<typeof SamlIdentityProviderSchema>
export type SamlProfile = z.infer<typeof SamlProfileSchema>

export type CreateIdentityProviderPayload = z.infer<
  typeof CreateIdentityProviderPayloadSchema
>
export type UpdateIdentityProviderPayload = z.infer<
  typeof UpdateIdentityProviderPayloadSchema
>
export type UpdateSpConfigurationPayload = z.infer<
  typeof UpdateSpConfigurationPayloadSchema
>

export type ImportMetadataUrlPayload = z.infer<
  typeof ImportMetadataUrlPayloadSchema
>
export type ImportMetadataFilePayload = z.infer<
  typeof ImportMetadataFilePayloadSchema
>
export type ImportMetadataResult = z.infer<typeof ImportMetadataResultSchema>

export type SamlTestConfig = z.infer<typeof SamlTestConfigSchema>
export type SamlTestStatusResponse = z.infer<
  typeof SamlTestStatusResponseSchema
>
export type SamlTestStartResponse = z.infer<typeof SamlTestStartResponseSchema>

export type SamlConfiguration = z.infer<typeof SamlConfigurationSchema>
