/**
 * Generated Zod validator for claims/entities/carc.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const carc = z
  .object({
    code: z
      .string()
      .describe('Claim Adjustment Reason Code (e.g., CO144, PR2, CO45).'),
    amount: z
      .number()
      .describe(
        'Associated adjustment amount (positive or negative as applicable).'
      )
      .optional(),
    description: z
      .string()
      .describe(
        "Human-readable description of the CARC (e.g., 'Contract Allowable C')."
      )
      .optional()
  })
  .describe(
    'Individual CARC entry applied as part of an adjudication adjustment.'
  )
