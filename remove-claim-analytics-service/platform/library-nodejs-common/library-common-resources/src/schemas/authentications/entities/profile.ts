/**
 * Generated Zod validator for authentications/entities/profile.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const profile = z
  .object({
    role_id: z
      .string()
      .describe('Unique identifier for the role assigned to this profile.'),
    group_name: z
      .string()
      .describe('Name of the group associated with this profile.')
  })
  .describe('Authentication profile entity with role and group assignments.')
