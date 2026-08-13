/**
 * Reserved keys in ChartDataPoint that are not actual data values
 */
const RESERVED_KEYS = ['key', 'tick'] as const

/**
 * Checks if a key in a ChartDataPoint represents actual data (not metadata)
 * @param key - The key to check
 * @returns true if the key represents data, false if it's a reserved key like 'key' or 'tick'
 */
export const isDataKey = (key: string): boolean =>
  !(RESERVED_KEYS as readonly string[]).includes(key)
