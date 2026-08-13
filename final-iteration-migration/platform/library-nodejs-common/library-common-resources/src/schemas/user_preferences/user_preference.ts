/**
 * Generated Zod validator for user_preferences/user_preference.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const userPreference = z
  .object({
    user_id: z
      .string()
      .describe("Foreign key reference to the User's _id field."),
    name: z.string().describe('Name/key of the preference setting.'),
    value: z.string().describe('JSON stringified value of the preference.'),
    created_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp when this preference was created.')
      .optional(),
    updated_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp when this preference was last updated.')
      .optional()
  })
  .describe('User preferences')
