import { z } from 'zod'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'

// Derive field validators from the shared library schema to keep constraints in sync
const backendConfig = ConnectionDomain.validators.SQLConfigSchema.shape

/**
 * Zod schema for database connection form
 * Derived from middleware ConnectionDataSchema.shape.config
 *
 * String fields (except password) have a .trim() transform applied:
 * - The raw form input is left untouched in the UI until data reloads from the server
 * - safeParse().data (used for API payloads) contains trimmed values
 * - Validation runs on the trimmed value, so whitespace-only inputs fail min(1) as required
 *
 * Note: Port converted from backend number to string for form UX,
 * validated to match backend number().min(1).max(65535) constraints
 */
export const DatabaseConnectionFormSchema = z.object({
  host: z.string().trim().min(1).pipe(backendConfig.host).default(''),

  // Port is string in form, validated as valid port number (1-65535)
  // Converted to number when building API payload
  port: z
    .string()
    .trim()
    .min(1)
    .refine(
      val => {
        if (!val) return true
        // Require all-digit string, then delegate range validation to the backend schema
        // so min/max bounds stay in sync automatically
        return (
          /^\d+$/.test(val) && backendConfig.port.safeParse(Number(val)).success
        )
      },
      {
        params: { code: 'invalid_port' }
      }
    )
    .default(''),

  database: z.string().trim().min(1).pipe(backendConfig.database).default(''),

  // Backend uses 'user', form uses 'username' for clarity
  username: z.string().trim().min(1).pipe(backendConfig.user).default(''),

  // Password is optional for updates (only sent if changed during edit)
  // Backend requires it, so we can't derive with .optional() override
  // No trim — password fields must preserve exact input
  password: z.string().default('')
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
