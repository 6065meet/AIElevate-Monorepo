import { z } from 'zod'

export const PdfRequestSchema = z.object({
  url: z.string().url('Invalid URL format'),
  options: z.record(z.string(), z.unknown()).optional()
})

export const PdfResponseSchema = z.instanceof(Buffer)
