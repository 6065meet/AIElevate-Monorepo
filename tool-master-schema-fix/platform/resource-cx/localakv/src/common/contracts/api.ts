import { z } from 'zod'

/**
 * Schema for API error payloads.
 */
export const ApiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional()
})

/**
 * Schema for response metadata.
 */
export const ApiMetaSchema = z.object({
  requestId: z.string().optional()
})

/**
 * Builds a success envelope schema around a data schema.
 */
export const apiSuccessSchema = <TSchema extends z.ZodTypeAny>(
  schema: TSchema
) =>
  z.object({
    data: schema,
    meta: ApiMetaSchema.optional(),
    error: z.null().optional()
  })

/**
 * Schema for API error envelopes.
 */
export const ApiErrorEnvelopeSchema = z.object({
  data: z.null(),
  error: ApiErrorSchema,
  meta: ApiMetaSchema.optional()
})

/**
 * Error payload type.
 */
export type ApiError = z.infer<typeof ApiErrorSchema>

/**
 * Error envelope type.
 */
export type ApiErrorEnvelope = z.infer<typeof ApiErrorEnvelopeSchema>

/**
 * Success envelope type.
 */
export type ApiSuccess<T> = {
  data: T
  meta?: { requestId?: string }
  error?: null
}
