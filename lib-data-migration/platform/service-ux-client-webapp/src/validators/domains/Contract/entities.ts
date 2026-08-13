import { z } from 'zod'

/**
 * Payer entity schema
 * Temporary local schema until it's added to library-common-resources
 */
export const PayerSchema = z.object({
  id: z.string(),
  name: z.string(),
  icon: z.string()
})
