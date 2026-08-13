/**
 * Generated Zod validator for master_schema/entities/hopi.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const hopi = z
  .object({
    ChiefComplaint: z.string().describe('Chief complaint').optional(),
    Note: z.string().describe('Clinical note').optional(),
    create_timestamp: z
      .string()
      .describe('Record creation timestamp')
      .optional()
  })
  .describe('History of present illness record')
