import type { z } from 'zod'

/**
 * Utility type to create a partial pick from a Zod schema.
 */
export type PickFrom<TZodSchema extends z.ZodType> = Partial<
  Record<keyof z.infer<TZodSchema>, boolean>
>
