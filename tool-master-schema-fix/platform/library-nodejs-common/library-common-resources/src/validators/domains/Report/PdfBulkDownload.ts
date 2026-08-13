import { z } from 'zod'

export const PdfBulkDownloadRequestSchema = z.object({
  urls: z
    .string()
    .url('Invalid URL format')
    .array()
    .min(1, 'urls must contain at least one url')
    .max(10, 'Maximum 10 URLs can be downloaded at once')
    .refine(urls => new Set(urls).size === urls.length, {
      message: 'urls must contain unique values'
    }),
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
export const PdfBulkDownloadResponseSchema = z.any()
