/**
 * Service-ai-data specific validators.
 */

import { z } from 'zod'

export const ServiceAiDataCreateOrUpdateResponseSchema = z.union([
  // if Success
  z.object({
    message: z.string()
  }),
  // if Error
  z.object({
    detail: z.string()
  })
])

export const ServiceAiDataDeleteResponseSchema = z.union([
  // if Success
  z.object({
    message: z.string()
  }),
  // if Error
  z.object({
    detail: z.string()
  })
])

export const ServiceAiDataDeleteBulkResponseSchema = z.object({
  deleted: z.number().int().nonnegative(),
  errors: z.array(z.any())
})
