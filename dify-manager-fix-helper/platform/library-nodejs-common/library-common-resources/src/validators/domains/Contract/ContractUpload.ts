import { z } from 'zod'

/**
 * Upload status enum
 */
export const UploadStatusEnumSchema = z.enum(['in_progress', 'uploaded'])

/**
 * Response schema for PUT /contracts/<contractId>/upload (206 Partial Content)
 */
export const ContractUploadPartialResponseSchema = z.object({
  contractId: z.string(),
  receivedBytes: z.number(), // sum of received chunks-length
  totalBytes: z.number(), // <total-length>
  status: z.literal('in_progress'),
  uploadId: z.string() // uuid
})

/**
 * Response schema for PUT /contracts/<contractId>/upload (201 Created)
 */
export const ContractUploadCompleteResponseSchema = z.object({
  contractId: z.string(),
  size: z.number(), // <total-length>
  status: z.literal('uploaded'),
  uploadedAt: z.string() // iso-date-time
})

/**
 * Combined response schema for PUT /contracts/<contractId>/upload
 */
export const ContractUploadResponseSchema = z.union([
  ContractUploadPartialResponseSchema,
  ContractUploadCompleteResponseSchema
])
