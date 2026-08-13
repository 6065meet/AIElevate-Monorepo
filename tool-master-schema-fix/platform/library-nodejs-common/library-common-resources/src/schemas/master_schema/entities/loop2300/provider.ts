/**
 * Generated Zod validator for master_schema/entities/loop2300/provider.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const provider = z
  .object({
    firstName: z.string().describe('Provider first name').optional(),
    lastName: z.string().describe('Provider last name').optional(),
    middleInitial: z.string().describe('Provider middle initial').optional(),
    providerId: z
      .string()
      .regex(/^[0-9]{10}$/)
      .describe('Provider identifier (NPI)')
      .optional()
  })
  .describe('Healthcare provider information (rendering, referring, etc.)')
