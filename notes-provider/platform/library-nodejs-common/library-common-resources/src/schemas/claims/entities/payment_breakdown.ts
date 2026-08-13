/**
 * Generated Zod validator for claims/entities/payment_breakdown.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const paymentBreakdown = z
  .object({
    billed_amount: z
      .number()
      .describe('Total amount billed by the provider for the claim or service.')
      .optional(),
    allowed_amount: z
      .number()
      .describe('Amount allowed by the payer after adjudication.')
      .optional(),
    paid_amount: z
      .number()
      .describe('Amount actually paid by the payer.')
      .optional(),
    denied_amount: z
      .number()
      .describe('Amount denied by the payer.')
      .optional(),
    potential_amount: z
      .number()
      .describe(
        'Estimated recoverable revenue if the recommendation is applied.'
      )
      .optional()
  })
  .describe(
    'Breakdown of billed, allowed, paid, denied, and potential amounts for claim/service.'
  )
