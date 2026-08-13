import { z } from 'zod'

export const PdfRequestSchema = z.object({
  url: z.string().url('Invalid URL format'),
  options: z.record(z.string(), z.unknown()).optional()
})

/**
 * Schema for PDF retrieval response (binary data)
 * No validation is performed on the response as it is expected to be binary data (Buffer or Blob)
 */
export const PdfResponseSchema = z.any()
