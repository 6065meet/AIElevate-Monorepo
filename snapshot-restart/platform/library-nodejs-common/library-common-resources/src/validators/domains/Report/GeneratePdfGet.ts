import { z } from 'zod'

/**
 * Schema for PDF generation request
 */
export const GeneratePdfRequestSchema = z.object({
  url: z.string().url('Invalid URL format')
})

/**
 * Schema for PDF generation success response (binary data)
 * No validation is performed on the response as it is expected to be binary data (Buffer or Blob)
 */
export const GeneratePdfResponseSchema = z.any()
