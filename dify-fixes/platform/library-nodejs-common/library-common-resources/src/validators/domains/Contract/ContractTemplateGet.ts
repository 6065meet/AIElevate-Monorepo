import { z } from 'zod'

/**
 * Response schema for GET /contracts/template
 */
export const ContractTemplateGetResponseSchema = z.object({
  template: z.string()
})
