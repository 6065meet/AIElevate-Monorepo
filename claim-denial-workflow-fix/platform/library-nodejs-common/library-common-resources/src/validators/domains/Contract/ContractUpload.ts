import { z } from 'zod'

/**
 * Upload status enum
 */
export const UploadStatusEnumSchema = z.enum(['in_progress', 'uploaded'])

/**
 * Response schema for POST /contracts/upload/agent (206 Partial Content)
 */
export const ContractUploadPartialResponseSchema = z.object({
  fileId: z.string(), // generated UUID
  receivedBytes: z.number(), // sum of received chunks-length
  totalBytes: z.number(), // <total-length>
  status: z.literal('in_progress'),
  uploadId: z.string() // uuid
})

/**
 * Response schema for POST /contracts/upload/agent (201 Created)
 */
export const ContractUploadCompleteResponseSchema = z.object({
  fileId: z.string(), // generated UUID
  size: z.number(), // <total-length>
  status: z.literal('uploaded'),
  uploadedAt: z.string() // iso-date-time
})

/**
 * Combined response schema for POST /contracts/upload/agent
 */
export const ContractUploadResponseSchema = z.union([
  ContractUploadPartialResponseSchema,
  ContractUploadCompleteResponseSchema
])
