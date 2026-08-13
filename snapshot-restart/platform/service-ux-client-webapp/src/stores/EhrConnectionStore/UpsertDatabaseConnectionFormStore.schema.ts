import { z } from 'zod'

/**
 * SQL Config schema for form validation
 * Matches the middleware SQLConfigSchema (not exported, so defined here)
 */
const SQLConfigSchema = z.object({
  type: z.literal('sql'),
  host: z.string().min(1, 'Host is required'),
  port: z.number().min(1).max(65535, 'Port must be between 1 and 65535'),
  user: z.string().min(1, 'User is required'),
  password: z.string().min(1, 'Password is required'),
  database: z.string().min(1, 'Database is required')
})

/**
 * Helper to add trimmed validation to backend string schemas
 * Only adds check that trimmed length > 0 (prevents whitespace-only values)
 * Uses custom error code 'whitespace_only' for specific translation
 *
 * Note: Only applies when value has content (length > 0) but is all whitespace.
 * Empty values (length === 0) are handled by backend schema's required validation.
 */
const withTrimCheck = <T extends z.ZodString>(schema: T) =>
  schema.superRefine((val, ctx) => {
    if (val.length > 0 && val.trim().length === 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'Cannot be only whitespace', // Fallback if translation not available
        params: { code: 'whitespace_only' }
      })
    }
  })

// Get backend SQL config shape directly
const backendConfig = SQLConfigSchema.shape

/**
 * Zod schema for database connection form
 * Derived from middleware ConnectionDataSchema.shape.config
 *
 * Only enhancement: Adds trimmed validation to required string fields
 *
 * Note: Port converted from backend number to string for form UX,
 * validated to match backend number().min(1).max(65535) constraints
 */
export const DatabaseConnectionFormSchema = z.object({
  // Derive from backend, add trimmed validation
  host: withTrimCheck(backendConfig.host),

  // Port is string in form, validated as valid port number (1-65535)
  // Converted to number when building API payload
  port: z
    .string()
    .min(1, 'Port is required')
    .refine(
      val => {
        if (!val) return true
        const num = Number.parseInt(val, 10)
        return !Number.isNaN(num) && num >= 1 && num <= 65535
      },
      {
        message: 'Invalid port', // Fallback if translation not available
        params: { code: 'invalid_port' }
      }
    ),

  // Derive from backend, add trimmed validation
  database: withTrimCheck(backendConfig.database),

  // Backend uses 'user', form uses 'username' for clarity
  // Derive from backend, add trimmed validation
  username: withTrimCheck(backendConfig.user),

  // Password is optional for updates (only sent if changed during edit)
  // Backend requires it, so we can't derive with .optional() override
  password: z.string().optional()
})

/**
 * Type inferred from the Zod schema
 * This represents the form state structure
 */
export type DatabaseConnectionFormState = z.infer<
  typeof DatabaseConnectionFormSchema
>

/**
 * Union type of all form field names
 * Useful for type-safe field references
 */
export type DatabaseConnectionFormField = keyof DatabaseConnectionFormState
