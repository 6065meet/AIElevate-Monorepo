/**
 * Generated Zod validator for claims/entities/adjustment.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { carc } from './carc'
import { rarc } from './rarc'

export const adjustment = z
  .object({
    nature: z
      .string()
      .describe(
        'Adjustment nature/category (e.g., write-off, contractual, patient responsibility).'
      ),
    type: z.string().describe('Adjustment type code domain (e.g., CARC/RARC).'),
    created_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp when the adjustment was applied (ISO 8601).'),
    amount: z
      .number()
      .describe('Adjustment amount (positive or negative as applicable).'),
    carc_code: z
      .string()
      .describe('Claim Adjustment Reason Code (CARC) if applicable.')
      .optional(),
    rarc_code: z
      .string()
      .describe('Remittance Advice Remark Code (RARC) if applicable.')
      .optional(),
    description: z
      .string()
      .describe('Human-readable description of the adjustment.')
      .optional(),
    carcs: z
      .array(carc)
      .describe('Claim Adjustment Reason Codes (CARC) if applicable.')
      .optional(),
    rarcs: z
      .array(rarc)
      .describe('Remittance Advice Remark Codes (RARC) if applicable.')
      .optional()
  })
  .describe(
    'Adjudication adjustment entry (e.g., CARC/RARC) applied to claim/service.'
  )
