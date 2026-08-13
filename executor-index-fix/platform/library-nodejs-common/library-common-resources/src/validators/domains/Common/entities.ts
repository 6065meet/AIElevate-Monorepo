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

/**
 * Pagination schemas
 */

/**
 * Limit/offset pagination schema (traditional pagination)
 */
export const LimitOffsetPagingSchema = z.object({
  type: z.literal('limit-offset'),
  limit: z.number().int().positive().max(1000).default(50),
  offset: z.number().int().nonnegative().default(0)
})

/**
 * Bookmark-based pagination schema (Elasticsearch search_after)
 */
export const BookmarkPagingSchema = z.object({
  type: z.literal('bookmark'),
  pageSize: z.number().int().positive().max(1000).default(50),
  searchAfter: z.array(z.union([z.string(), z.number()])).optional()
})

/**
 * Discriminated union of pagination strategies
 */
export const PagingSchema = z.discriminatedUnion('type', [
  LimitOffsetPagingSchema,
  BookmarkPagingSchema
])

/**
 * Sort order enum
 */
export const SortOrderEnumSchema = z.enum(['asc', 'desc'])

/**
 * Generic sort schema for list endpoints
 */
export const SortSchema = z.object({
  field: z.string(),
  order: SortOrderEnumSchema.default('asc')
})
