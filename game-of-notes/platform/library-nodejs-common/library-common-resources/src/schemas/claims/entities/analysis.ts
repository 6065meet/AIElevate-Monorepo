/**
 * Generated Zod validator for claims/entities/analysis.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const analysis = z
  .object({
    instructions: z
      .string()
      .describe('Actionable steps to resolve or improve reimbursement outcome.')
      .optional(),
    rationale: z
      .string()
      .describe(
        'Explanation and supporting reasoning behind the recommendation.'
      )
      .optional()
  })
  .describe(
    'Narrative analysis containing instructions and rationale for recommendations.'
  )
