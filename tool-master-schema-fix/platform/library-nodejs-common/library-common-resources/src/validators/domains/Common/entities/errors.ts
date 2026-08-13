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
  // When AKV does not contain the required es-admin-email key
  'es_admin_email_missing',
  // When onboarding is in progress
  'onboarding_in_progress'
])

export const RouteErrorSchema = z.object({
  type: RouteErrorTypeEnumSchema,
  error: z.string(),
  meta: z.record(z.string(), z.unknown()).optional()
})
