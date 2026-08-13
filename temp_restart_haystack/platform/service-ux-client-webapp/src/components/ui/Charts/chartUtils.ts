/**
 * Reserved keys in ChartDataPoint that are not actual data values
 */
const RESERVED_KEYS = ['key', 'tick'] as const

// Denied claims buckets include these schema-required metadata fields.
// They are not chart series and must be excluded from dynamic series key extraction.
const DENIED_CLAIMS_METADATA_KEYS = [
  'bucketLabelStartDate',
  'bucketLabelEndDate'
] as const

/**
 * Checks if a key in a ChartDataPoint represents actual data (not metadata)
 * @param key - The key to check
 * @returns true if the key represents data, false if it's a reserved key like 'key' or 'tick'
 */
export const isDataKey = (key: string): boolean =>
  !(
    (RESERVED_KEYS as readonly string[]).includes(key) ||
    (DENIED_CLAIMS_METADATA_KEYS as readonly string[]).includes(key)
  )
