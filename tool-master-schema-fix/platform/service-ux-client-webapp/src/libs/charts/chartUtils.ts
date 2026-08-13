/**
 * Pure chart data utilities with no React or UI dependencies.
 * Kept in libs/ so stores can import without a store → UI layer dependency.
 */

// Reserved keys in ChartDataPoint that are not actual data-series values.
const RESERVED_KEYS = ['key', 'tick', 'dateKey'] as const

// Denied-claims buckets include these schema-required metadata fields;
// they are not chart series and must be excluded from dynamic key extraction.
const DENIED_CLAIMS_METADATA_KEYS = [
  'bucketLabelStartDate',
  'bucketLabelEndDate'
] as const

/**
 * Returns true when a ChartDataPoint key represents an actual data series
 * (i.e. not a reserved metadata key like 'key', 'tick', or date fields).
 */
export const isDataKey = (key: string): boolean =>
  !(
    RESERVED_KEYS.some(reservedKey => reservedKey === key) ||
    DENIED_CLAIMS_METADATA_KEYS.some(metadataKey => metadataKey === key)
  )
