import { z } from 'zod'

/** Zod schema for the identity provider drawer form. */
export const IdentityProviderFormSchema = z.object({
  name: z.string().trim().min(1).default(''),
  entityId: z.string().trim().min(1).default(''),
  ssoUrl: z.string().trim().min(1).default(''),
  sloUrl: z.string().trim().default(''),
  certificate: z.string().trim().min(1).default(''),
  caCertificate: z.string().trim().default(''),
  enabled: z.boolean().default(true),
  metadataUrl: z.string().trim().default('')
})

export type IdentityProviderFormState = z.infer<
  typeof IdentityProviderFormSchema
>

export type IdentityProviderFormField = keyof IdentityProviderFormState

/** Zod schema for the SP configuration form (editable toggles + fields). */
export const SpConfigFormSchema = z.object({
  active: z.boolean().default(false),
  signupEnabled: z.boolean().default(false),
  activateNewAccount: z.boolean().default(false),
  autoLogin: z.boolean().default(false),
  signOutgoingRequests: z.boolean().default(false),
  spEntityId: z.string().trim().default(''),
  defaultRole: z.string().trim().default('')
})

export type SpConfigFormState = z.infer<typeof SpConfigFormSchema>

export type SpConfigFormField = keyof SpConfigFormState
