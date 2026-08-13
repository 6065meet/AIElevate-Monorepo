import { z } from 'zod'

/**
 * Payer schema
 */
export const PayerSchema = z.object({
  id: z.string(),
  name: z.string()
})

/**
 * Response schema for GET /contracts/payers
 */
export const PayersGetResponseSchema = PayerSchema.array()
