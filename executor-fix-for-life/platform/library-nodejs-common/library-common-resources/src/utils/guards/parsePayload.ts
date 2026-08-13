import type { Counter } from 'prom-client'
import z from 'zod'
import { getSchemaName } from '../logging/getSchemaName'

/**
 * Safely parses payload with Zod schema validation without throwing exceptions.
 * Logs validation errors to metrics counter if provided.
 */
export function safeParsePayload<S extends z.ZodTypeAny>(
  schema: S,
  data: unknown,
  errorCounter?: Counter
): z.ZodSafeParseResult<z.core.output<S>> {
  const validatedRequest = schema.safeParse(data)

  if (!validatedRequest.success && errorCounter) {
    validatedRequest.error.issues.forEach(issue => {
      errorCounter
        .labels(getSchemaName(schema), issue.path.join('.'), issue.code)
        .inc()
    })
  }

  return validatedRequest
}

/**
 * Strictly parses payload with Zod schema validation, throwing on validation errors.
 * Logs validation errors to metrics counter before throwing if provided.
 */
export function strictParsePayload<S extends z.ZodTypeAny>(
  schema: S,
  data: unknown,
  errorCounter?: Counter
): z.infer<S> {
  try {
    return schema.parse(data)
  } catch (error) {
    if (error instanceof z.ZodError && errorCounter) {
      error.issues.forEach(issue => {
        errorCounter
          .labels(getSchemaName(schema), issue.path.join('.'), issue.code)
          .inc()
      })
    }
    throw error
  }
}
