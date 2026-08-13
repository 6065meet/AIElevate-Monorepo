import { z } from 'zod'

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
