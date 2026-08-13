import { z } from 'zod'

/**
 * Helper to add trimmed validation to backend string schemas
 * Only adds check that trimmed length > 0 (prevents whitespace-only values)
 * Uses custom error code 'whitespace_only' for specific translation
 */
const withTrimCheck = <T extends z.ZodString>(schema: T) =>
  schema.superRefine((val, ctx) => {
    if (val.length > 0 && val.trim().length === 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'Cannot be only whitespace',
        params: { code: 'whitespace_only' }
      })
    }
  })

/**
 * Zod schema for the SMB file share connection form.
 *
 * Fields:
 * - smbPath  → maps to backend `config.host` (full SMB path URL, e.g. smb://server/share)
 * - username → maps to backend `config.user`
 * - password → optional for form (required on create / when unlocked on edit)
 *
 * Port is not exposed in the UI and defaults to 445 when building API payloads.
 */
export const FileShareFormSchema = z.object({
  smbPath: withTrimCheck(
    z
      .string()
      .min(1, 'SMB Share Path is required')
      .regex(
        /^(smb:\/\/[^/\\]+\/[^/\\]+|\\\\[^\\/]+\\[^\\/]+)/,
        'Invalid SMB share path. Expected \\\\server\\share or smb://server/share'
      )
  ),

  username: withTrimCheck(z.string().min(1, 'Username is required')),

  // Password is optional for updates (only sent if changed during edit)
  password: z.string().optional()
})

/**
 * Type inferred from the Zod schema
 */
export type FileShareFormState = z.infer<typeof FileShareFormSchema>

/**
 * Union type of all form field names
 */
export type FileShareFormField = keyof FileShareFormState
