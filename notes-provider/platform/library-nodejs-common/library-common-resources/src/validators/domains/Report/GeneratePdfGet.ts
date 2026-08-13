import { z } from 'zod'

/**
 * Schema for PDF generation request
 */
export const GeneratePdfRequestSchema = z.object({
  url: z.string().url('Invalid URL format')
})

/**
 * Schema for PDF generation success response (binary data)
 * Accepts both Buffer and Uint8Array since Puppeteer returns Uint8Array
 */
export const GeneratePdfResponseSchema = z.union([
  z.instanceof(Buffer),
  z.instanceof(Uint8Array)
])
