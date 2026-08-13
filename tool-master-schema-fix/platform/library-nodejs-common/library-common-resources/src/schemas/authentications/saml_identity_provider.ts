/**
 * Generated Zod validator for authentications/saml_identity_provider.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { profile } from './entities/profile'

export const samlIdentityProvider = z
  .object({
    id: z.string().describe('Unique identifier for this identity provider.'),
    name: z
      .string()
      .describe(
        'Display name for this identity provider (e.g., Okta, Entra ID).'
      ),
    enabled: z
      .boolean()
      .describe('Whether this identity provider is currently enabled.'),
    entity_id: z.string().describe("IdP Entity ID from the IdP's metadata."),
    sso_url: z
      .string()
      .describe('Single Sign-On URL where AuthnRequests are redirected.'),
    slo_url: z
      .string()
      .describe('Single Logout URL where LogoutRequests are sent (optional).')
      .optional(),
    certificate: z
      .string()
      .describe(
        'IdP public certificate in PEM format for verifying assertion signatures.'
      ),
    certificate_expires_at: z
      .string()
      .datetime({ offset: true })
      .describe('ISO 8601 date when the IdP certificate expires (optional).')
      .optional(),
    ca_certificate: z
      .string()
      .describe(
        'Custom CA certificate for self-signed or air-gapped IdPs (optional).'
      )
      .optional(),
    role_overrides_enabled: z
      .boolean()
      .describe(
        'Whether role overrides are enabled for this IdP. When false, tenant defaults are used.'
      )
      .optional(),
    profiles: z
      .array(profile)
      .describe(
        'Role mapping profiles for this IdP (only used when role_overrides_enabled is true).'
      )
      .optional(),
    default_role_id: z
      .string()
      .describe(
        'Default role assigned when no profile matches (only used when role_overrides_enabled is true).'
      )
      .optional(),
    created_at: z
      .string()
      .datetime({ offset: true })
      .describe('ISO 8601 timestamp when this IdP was created.'),
    updated_at: z
      .string()
      .datetime({ offset: true })
      .describe('ISO 8601 timestamp when this IdP was last updated.')
  })
  .describe('Identity Provider configuration for SAML authentication.')
