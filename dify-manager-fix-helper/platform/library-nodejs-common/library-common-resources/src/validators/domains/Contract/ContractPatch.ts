import { z } from 'zod'

/**
 * Request schema for PATCH /contracts/<contractId>
 */
export const ContractPatchRequestSchema = z.object({
  name: z.string().optional(),
  payer: z.string().optional(),
  provider: z.string().optional(),
  effectiveDate: z.string().optional(), // iso-date
  endDate: z.string().optional(), // iso-date
  organizationIds: z.array(z.string()).optional()
})

/**
 * Response schema for PATCH /contracts/<contractId>
 */
export const ContractPatchResponseSchema = z.object({
  name: z.string().optional(),
  payer: z.string().optional(),
  provider: z.string().optional(),
  effectiveDate: z.string().optional(), // iso-date
  endDate: z.string().optional(), // iso-date
  organizationIds: z.array(z.string())
})
