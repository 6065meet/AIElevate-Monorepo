import { z } from 'zod'

export const RouteErrorTypeEnumSchema = z.enum([
  // Error when validation of request/response fails (400)
  'ValidationError',
  // Generic bad request error (400)
  'BadRequest',
  // Not authenticated (401)
  'Unauthenticated',
  // Authenticated but not authorized (403)
  'Forbidden',
  // Resource not found (404)
  'NotFound',
  // Internal error (500 - When something unexpected happens)
  'InternalServerError',
  // Feature not implemented (501)
  'NotImplemented',
  // Bad gateway error (502)
  'BadGateway',
  // Service unavailable (503)
  'ServiceUnavailable'
])

export const RouteErrorStatusSchema = z.enum([
  // When connection to ES has been lost
  'es_connection_lost',
  // When onboarding is in progress
  'onboarding_in_progress'
])

export const RouteErrorSchema = z.object({
  type: RouteErrorTypeEnumSchema,
  error: z.string(),
  meta: z.record(z.string(), z.string()).optional()
})

export const DefaultReqHeadersSchema = z.object({
  'x-request-id': z.string().optional(),
  'x-user-id': z.string().optional()
})

/**
 * Service-ai-data specific validators.
 */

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
