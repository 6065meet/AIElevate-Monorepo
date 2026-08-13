import type { z } from 'zod'
import { ConnectionFrequencySchema } from './entities'

/**
 * Returns a valid Frequency, defaulting to 'daily' if invalid
 */
export function ensureConnectionFrequency(
  value: unknown
): z.infer<typeof ConnectionFrequencySchema> {
  const results = ConnectionFrequencySchema.safeParse(value)
  return results.success ? results.data : 'daily'
}
