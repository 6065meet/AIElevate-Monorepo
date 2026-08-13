import { z } from 'zod'

/**
 * URL search-param key for the global organization filter.
 * Declared once here so every route shares the same key and no page redeclares it.
 */
export const ORGANIZATION_IDS_PARAM_KEY = 'organizationIds'

/**
 * Global search schema applied at the root route.
 * Kept as a raw optional string so we can distinguish three states downstream:
 *   - absent (undefined) → fall back to user preferences
 *   - empty ('')         → select all organizations (including future ones)
 *   - list ('a,b')       → explicit comma-separated selection
 */
export const organizationIdsSearchSchema = z.object({
  [ORGANIZATION_IDS_PARAM_KEY]: z.string().optional()
})

/**
 * Picks only the search params that should persist across Claim Flow route
 * boundaries — the global organization filter. List filter and sort params are
 * intentionally dropped so one view's filters/sort never carry into another when
 * switching tabs or following the Claim Flow breadcrumb/version redirects. Each
 * grid still treats its own URL as the source of truth for its filters, so a
 * route landed on with no filter params shows none (AI-14339).
 */
export function pickGlobalSearchParams(
  search: Record<string, unknown>
): Record<string, unknown> {
  const orgValue = search[ORGANIZATION_IDS_PARAM_KEY]
  return orgValue === undefined
    ? {}
    : { [ORGANIZATION_IDS_PARAM_KEY]: orgValue }
}

/**
 * Discriminated result of parsing the raw organizationIds param value.
 */
export type ParsedOrganizationIdsParam =
  | { kind: 'absent' }
  | { kind: 'all' }
  | { kind: 'list'; ids: string[] }

/**
 * Parse the raw organizationIds param value into a discriminated selection.
 * `URLSearchParams.get` returns `null` when the key is absent and `''` when present-but-empty,
 * which is exactly the distinction the acceptance criteria rely on.
 */
export function parseOrganizationIdsParam(
  raw: string | null | undefined
): ParsedOrganizationIdsParam {
  if (raw === null || raw === undefined) {
    return { kind: 'absent' }
  }

  const ids = raw
    .split(',')
    .map(id => id.trim())
    .filter(id => id.length > 0)

  if (ids.length === 0) {
    return { kind: 'all' }
  }

  return { kind: 'list', ids }
}

/**
 * Serialize the active organization filter state into a param value, or `undefined` to omit it.
 *   - non-empty list   → 'a,b'
 *   - explicit all      → '' (select all, including future organizations)
 *   - default/prefs    → undefined (omit the param entirely)
 */
export function serializeOrganizationIdsParam(
  ids: string[] | null,
  isExplicitAll: boolean
): string | undefined {
  if (ids && ids.length > 0) {
    return ids.join(',')
  }

  if (isExplicitAll) {
    return ''
  }

  return undefined
}

/**
 * Forces the "all organizations" selection (`organizationIds=`) onto a URL.
 * Use for single-entity exports/prints (e.g. a claim recommendation) that are addressed by
 * id and must never be filtered out by an inherited or preference-based organization filter —
 * a headless PDF renderer would otherwise apply whatever org scope the URL carried.
 */
export function urlWithAllOrganizations(href: string): string {
  const url = new URL(href)
  url.searchParams.set(ORGANIZATION_IDS_PARAM_KEY, '')
  return url.toString()
}
