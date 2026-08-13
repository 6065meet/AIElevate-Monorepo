/**
 * Generated Zod validator for users/entities/user_role.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const userRole = z
  .enum([
    'role_no_access',
    'role_viewer',
    'role_contributor',
    'role_admin',
    'role_internal'
  ])
  .describe('User role enum.')
