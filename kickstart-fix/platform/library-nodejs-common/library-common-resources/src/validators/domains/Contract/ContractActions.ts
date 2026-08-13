import { z } from 'zod'

/**
 * Response schema for POST /contracts/<contractId>/deactivate
 */
export const ContractDeactivateResponseSchema = z.object({
  message: z.string(),
  error: z.string().optional()
})

/**
 * Response schema for POST /contracts/<contractId>/publish
 */
export const ContractPublishResponseSchema = z.object({
  id: z.string()
})

/**
 * Response schema for DELETE /contracts/<contractId>
 */
export const ContractDeleteResponseSchema = z.object({
  message: z.string()
})
