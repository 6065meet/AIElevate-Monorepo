import { z } from 'zod'

/**
 * Loose type representing all feature flags as a record as some flags can be added/removed dynamically.
 */
export const FeatureFlagRecordSchema = z.record(z.string(), z.unknown())
