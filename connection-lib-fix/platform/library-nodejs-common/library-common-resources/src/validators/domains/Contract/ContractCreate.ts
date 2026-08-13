import { z } from 'zod'

/**
 * Request schema for POST /contracts
 */
export const ContractCreateRequestSchema = z.object({
  name: z.string(),
  payer: z.string(),
  organizationIds: z.array(z.string()),
  effectiveDate: z.string(), // iso-date
  endDate: z.string() // iso-date
})

/**
 * Response schema for POST /contracts
 */
export const ContractCreateResponseSchema = z.object({
  id: z.string(),
  uploadUrl: z.string() // the URL on which the UI will send the completed Contract
})
