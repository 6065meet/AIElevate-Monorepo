/**
 * Generated Zod validator for authentications/authentication_configuration.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { profile } from './entities/profile'

export const authenticationConfiguration = z
  .object({
    id: z
      .enum(['microsoft', 'email', 'google', 'saml'])
      .describe('Unique identifier for this authentication configuration.'),
    name: z
      .string()
      .describe('Display name for this authentication configuration.'),
    description: z
      .string()
      .describe(
        'Human-readable description of this authentication configuration.'
      )
      .optional(),
    active: z
      .boolean()
      .describe(
        'Whether this authentication configuration is currently active.'
      ),
    type: z
      .string()
      .describe(
        'Type of authentication method (e.g., oauth, saml, ldap, magic_link).'
      ),
    protocol: z
      .string()
      .describe('Authentication protocol used (e.g., oauth2, saml2).')
      .optional(),
    sortId: z
      .number()
      .int()
      .describe('Sort order for displaying authentication configurations.'),
    profiles: z
      .array(profile)
      .describe(
        'List of authentication profiles with role and group assignments.'
      )
      .optional(),
    signup_enabled: z
      .boolean()
      .describe(
        'Whether new user signup is enabled for this authentication method.'
      ),
    auto_login: z
      .boolean()
      .describe(
        'Whether users are automatically logged in after authentication.'
      )
      .optional(),
    activate_new_account: z
      .boolean()
      .describe('Whether new accounts are automatically activated.')
      .optional(),
    link_expiry_time: z
      .number()
      .int()
      .describe('Time in seconds after which authentication links expire.')
      .optional(),
    email_subject: z
      .string()
      .describe('Subject line for authentication emails.')
      .optional(),
    default_role_name: z
      .string()
      .describe('Default role name assigned to new users.')
      .optional(),
    default_role_id: z
      .string()
      .describe('Unique identifier of the default role assigned to new users.')
      .optional(),
    sign_outgoing_requests: z
      .boolean()
      .describe('SAML only: whether to sign AuthnRequests sent to IdPs.')
      .optional(),
    sp_entity_id: z
      .string()
      .describe(
        'SAML only: Service Provider Entity ID (default: revenue-recovery-{customer}).'
      )
      .optional(),
    sp_public_certificate: z
      .string()
      .describe('SAML only: Service Provider public certificate in PEM format.')
      .optional()
  })
  .describe(
    'Authentication configuration settings for various authentication providers and methods.'
  )
