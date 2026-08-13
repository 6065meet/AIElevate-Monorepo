import { z } from 'zod'

/**
 * Sort order enum
 */
export const SortOrderEnumSchema = z.enum(['asc', 'desc'])

export type SortOrderEnum = z.infer<typeof SortOrderEnumSchema>
