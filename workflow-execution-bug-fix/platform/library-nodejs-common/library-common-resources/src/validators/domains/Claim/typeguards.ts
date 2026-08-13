import type { z } from 'zod'
import {
  ClaimsSortFieldEnumSchema,
  ClaimsSortOrderEnumSchema
} from './ClaimList'
import { ClaimStatusSchema } from './entities'

/**
 * Returns a valid claim status or 'not_started' if the value is invalid.
 */
export function ensureClaimStatus(
  value: unknown
): z.infer<typeof ClaimStatusSchema> {
  const results = ClaimStatusSchema.safeParse(value)
  return results.success ? results.data : 'not_started'
}

/**
 * Returns a valid claim sort field or 'id' if the value is invalid.
 */
export function ensureClaimSortField(
  value: unknown
): z.infer<typeof ClaimsSortFieldEnumSchema> {
  const results = ClaimsSortFieldEnumSchema.safeParse(value)
  return results.success ? results.data : 'id'
}

/**
 * Returns a valid claim sort order or 'asc' if the value is invalid.
 */
export function ensureClaimSortOrder(
  value: unknown
): z.infer<typeof ClaimsSortOrderEnumSchema> {
  const results = ClaimsSortOrderEnumSchema.safeParse(value)
  return results.success ? results.data : 'asc'
}
