import { z } from 'zod'

export const ClaimEdiBulkDownloadRequestSchema = z.object({
  claimIds: z
    .string()
    .min(1, 'claim id cannot be empty')
    .array()
    .min(1, 'claimIds must contain at least one id')
    .max(10, 'Maximum 10 claims can be downloaded at once'),
  archiveName: z
    .string()
    .trim()
    .min(1, 'archiveName cannot be empty')
    .max(120, 'archiveName must be 120 characters or fewer')
    .optional(),
  includeManifest: z.boolean().optional().default(true),
  reason: z
    .string()
    .trim()
    .max(500, 'reason must be 500 characters or fewer')
    .optional()
})

/**
 * Binary zip archive response.
 * Validation intentionally bypassed because payload is raw binary.
 */
export const ClaimEdiBulkDownloadResponseSchema = z.any()
