/**
 * Generated Zod validator for claims/entities/claim_analysis.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const claimAnalysis = z
  .object({
    instructions: z
      .string()
      .describe(
        'Actionable steps the user should take to correct or improve claim reimbursement.'
      ),
    rationale: z
      .string()
      .describe(
        'Explanation of the reasoning and evidence supporting the recommended actions.'
      )
  })
  .describe(
    'Claim-level analysis providing instructions and rationale to resolve reimbursement issues.'
  )
