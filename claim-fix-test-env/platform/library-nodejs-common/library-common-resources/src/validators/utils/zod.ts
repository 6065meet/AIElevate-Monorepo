/** biome-ignore-all lint/suspicious/noExplicitAny: OK */
import type { z } from 'zod'

/**
 * Smart type that recursively browses an object and applies z.infer to Zod schemas.
 * Non-Zod values are preserved as-is.
 */
export type InferZodSchemas<T> = T extends z.ZodType<any, any, any>
  ? z.infer<T>
  : T extends Record<string, any>
    ? {
        [K in keyof T]: InferZodSchemas<T[K]>
      }
    : T
