import type { ZodType } from 'zod'

/**
 * Extracts a meaningful name from a Zod-like schema for error reporting
 */
export function getSchemaName(schema: ZodType): string {
  try {
    // Check if the schema has been explicitly named or has description
    if (schema?.description) {
      return schema.description
    }

    // Try to get a meaningful name from _def if available
    if (schema?.def.type) {
      return schema.def.type
    }

    // Try to infer from constructor name
    const constructorName = schema?.constructor?.name
    if (constructorName && constructorName !== 'Object') {
      return constructorName
    }

    // Default fallback
    return 'Schema'
  } catch (_e) {
    return 'Schema'
  }
}
