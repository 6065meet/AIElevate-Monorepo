import z from 'zod'

/**
 * Supports both typed boolean search values and raw string query params so the
 * print route behaves consistently on direct URL loads and router navigation.
 */
export const printSearchParamSchema = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform(value => value === true || value === 'true')
