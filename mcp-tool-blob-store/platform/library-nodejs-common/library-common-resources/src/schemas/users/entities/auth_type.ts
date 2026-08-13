/**
 * Generated Zod validator for users/entities/auth_type.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const authType = z
  .enum(['MICROSOFT', 'GOOGLE', 'MAGICLINK', 'SAML'])
  .describe('Authentication type enum.')
