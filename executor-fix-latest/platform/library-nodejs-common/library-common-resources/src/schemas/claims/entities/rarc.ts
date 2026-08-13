/**
 * Generated Zod validator for claims/entities/rarc.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const rarc = z
  .object({
    code: z.string().describe('Remittance Advice Remark Code (e.g., N807).'),
    description: z
      .string()
      .describe(
        "Human-readable description of the RARC (e.g., 'MIPS Payment Adj')."
      )
      .optional()
  })
  .describe(
    'Individual RARC entry applied as part of an adjudication adjustment.'
  )
