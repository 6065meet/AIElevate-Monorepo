import z from 'zod'

/**
 * Request schema for retrieving top N claims by contract matching
 * Frontend provides specific filter values for payer and procedure matching
 */
export const ClaimTopNRequestSchema = z.object({
  organizationIds: z.array(z.string()).optional(),
  topN: z.number().int().positive().default(10),
  payerId: z.string().trim().optional(),
  payerName: z.string().trim().optional(),
  codeType: z.string().trim().min(1, 'codeType is required'),
  code: z.string().trim().min(1, 'code is required')
})
