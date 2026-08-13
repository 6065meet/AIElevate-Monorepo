/**
 * Generated Zod validator for users/user.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { authType } from './entities/auth_type'
import { userRole } from './entities/user_role'

export const user = z
  .object({
    user: z
      .object({
        email: z
          .string()
          .email()
          .describe('Email address of the user (must be a valid email).'),
        name: z.string().describe('Name of the user.').optional(),
        active: z.boolean().describe('Whether the user account is active.'),
        createdAt: z
          .string()
          .datetime({ offset: true })
          .describe('Timestamp when the user account was created.')
          .optional(),
        lastSignIn: z
          .string()
          .datetime({ offset: true })
          .describe('Timestamp when the user last signed in.')
          .optional(),
        authTypes: z
          .array(authType)
          .describe('List of authentication types associated with the user.')
          .optional(),
        roles: z
          .array(userRole)
          .min(1)
          .describe('List of roles assigned to the user.'),
        groups: z
          .array(z.string())
          .describe('List of group identifiers.')
          .optional()
      })
      .optional()
  })
  .describe('User Object')
