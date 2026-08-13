import { z } from 'zod'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'

// Derive field validators from the shared library schema to keep constraints in sync
const backendConfig = ConnectionDomain.validators.SMBConfigSchema.shape
const UNC_PATH_REGEX = /^\\\\[a-zA-Z0-9.-]+\\[a-zA-Z0-9_$.-]+(\\[^\\]+)*$/
const isValidUNCPath = (path: string): boolean => {
  return UNC_PATH_REGEX.test(path)
}
/**
 * Zod schema for the SMB file share connection form.
 *
 * String fields (except password) have a .trim() transform applied:
 * - The raw form input is left untouched in the UI until data reloads from the server
 * - safeParse().data (used for API payloads) contains trimmed values
 * - Validation runs on the trimmed value, so whitespace-only inputs fail min(1) as required
 *
 * Fields:
 * - smbPath  → maps to backend `config.host` (UNC path, e.g. \\server\share)
 * - username → maps to backend `config.user`
 * - password → optional for form (required on create / when unlocked on edit)
 *
 * Port is not exposed in the UI and defaults to 445 when building API payloads.
 */
export const FileShareFormSchema = z.object({
  // smbPath maps to backend config.host — trim first, then validate UNC format
  smbPath: z
    .string()
    .trim()
    .min(1)
    .pipe(backendConfig.host)
    .superRefine((val, ctx) => {
      if (val.length > 0 && !isValidUNCPath(val)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Invalid UNC path',
          params: { code: 'invalid_unc_path' }
        })
      }
    })
    .default(''),

  // username maps to backend config.user
  username: z.string().trim().min(1).pipe(backendConfig.user).default(''),

  // Password is optional for updates (only sent if changed during edit)
  // No trim — password fields must preserve exact input
  password: z.string().default('')
})

/**
 * Type inferred from the Zod schema
 */
export type FileShareFormState = z.infer<typeof FileShareFormSchema>

/**
 * Union type of all form field names
 */
export type FileShareFormField = keyof FileShareFormState
