import { z } from 'zod'

const UpstreamValidationResponseDataSchema = z.object({
  meta: z.object({
    upstreamPayload: z.string().min(1)
  })
})

const UpstreamValidationErrorEnvelopeSchema = z.object({
  response: z.object({
    data: UpstreamValidationResponseDataSchema
  })
})

const UpstreamValidationPayloadSchema = z.object({
  detail: z.object({
    code_error: z.string()
  })
})

const UpstreamValidationPayloadStringSchema = z
  .string()
  .transform((value, context) => {
    try {
      return JSON.parse(value)
    } catch {
      context.addIssue({
        code: 'custom',
        message: 'Invalid upstream payload JSON'
      })
      return z.NEVER
    }
  })
  .pipe(UpstreamValidationPayloadSchema)

/**
 * Extracts an upstream validation error code from backend response data.
 */
export function getUpstreamValidationErrorCodeFromResponseData(
  data: unknown
): string | null {
  const parsedResponseData =
    UpstreamValidationResponseDataSchema.safeParse(data)

  if (!parsedResponseData.success) {
    return null
  }

  const parsedPayload = UpstreamValidationPayloadStringSchema.safeParse(
    parsedResponseData.data.meta.upstreamPayload
  )

  if (!parsedPayload.success) {
    return null
  }

  return parsedPayload.data.detail.code_error
}

/**
 * Extracts an upstream validation error code from structured backend error payloads.
 */
export function getUpstreamValidationErrorCode(error: unknown): string | null {
  const parsedEnvelope = UpstreamValidationErrorEnvelopeSchema.safeParse(error)

  if (!parsedEnvelope.success) {
    return null
  }

  return getUpstreamValidationErrorCodeFromResponseData(
    parsedEnvelope.data.response.data
  )
}
