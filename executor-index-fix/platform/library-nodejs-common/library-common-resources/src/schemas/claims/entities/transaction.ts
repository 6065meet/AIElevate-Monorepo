/**
 * Generated Zod validator for claims/entities/transaction.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { paymentBreakdown } from './payment_breakdown'

export const transaction = z
  .object({
    id: z
      .string()
      .describe(
        'Unique transaction identifier (e.g., charge, payment, or adjustment record).'
      ),
    type: z
      .string()
      .describe('Transaction type (e.g., charge, payment, adjustment).'),
    created_at: z
      .string()
      .datetime({ offset: true })
      .describe('Timestamp when the transaction was recorded (ISO 8601).'),
    payment: paymentBreakdown
  })
  .describe(
    'Financial transaction record such as charges, payments, or adjustments.'
  )
