import { z } from 'zod'

/**
 * Upload status enum for response schemas
 */
export const UploadStatusEnumSchema = z.enum(['in_progress', 'uploaded'])

/**
 * Upload progress status enum for progress tracking
 */
export const UploadProgressStatusEnumSchema = z.enum([
  'uploading',
  'uploaded',
  'error'
])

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

/**
 * Upload progress tracking schema
 * Used for real-time progress updates during file upload
 */
export const ContractUploadProgressSchema = z.object({
  fileId: z.string().describe('Unique identifier for the upload file'),
  receivedBytes: z.number().describe('Number of bytes received so far'),
  totalBytes: z.number().describe('Total number of bytes to upload'),
  status: UploadProgressStatusEnumSchema.describe(
    'Current status of the upload'
  ),
  uploadedAt: z
    .string()
    .optional()
    .describe('ISO timestamp when upload completed'),
  error: z.string().optional().describe('Error message if upload failed')
})

/**
 * Upload result schema
 * Returned after successful upload completion
 */
export const ContractUploadResultSchema = z.object({
  fileId: z.string().describe('Unique identifier for the uploaded file'),
  size: z.number().describe('Size of the uploaded file in bytes'),
  status: z.literal('uploaded').describe('Upload completion status'),
  uploadedAt: z.string().describe('ISO timestamp when upload completed')
})

/**
 * SSE Connection message schema
 * Sent when SSE connection is first established
 */
export const ContractUploadSSEConnectedSchema = z.object({
  type: z.literal('connected'),
  contractId: z.string().describe('Contract ID being tracked')
})

/**
 * SSE Progress update message schema
 * Sent during upload with current progress
 * Only includes 'uploading' status - completed and error states use dedicated schemas
 */
export const ContractUploadSSEProgressSchema = z.object({
  fileId: z.string().describe('Unique identifier for the upload file'),
  receivedBytes: z.number().describe('Number of bytes received so far'),
  totalBytes: z.number().describe('Total number of bytes to upload'),
  status: z.literal('uploading').describe('Current status of the upload')
})

/**
 * SSE Completion message schema
 * Sent when upload completes successfully
 */
export const ContractUploadSSECompleteSchema = z.object({
  fileId: z.string(),
  size: z.number().describe('Total size of uploaded file in bytes'),
  status: z.literal('uploaded'),
  uploadedAt: z.string()
})

/**
 * SSE Error message schema
 * Sent when upload fails
 */
export const ContractUploadSSEErrorSchema = z.object({
  fileId: z.string(),
  status: z.literal('error'),
  error: z.string().describe('Error message describing the failure')
})

/**
 * Combined SSE message schema
 * Union of all possible SSE message types
 */
export const ContractUploadSSEMessageSchema = z.union([
  ContractUploadSSEConnectedSchema,
  ContractUploadSSEProgressSchema,
  ContractUploadSSECompleteSchema,
  ContractUploadSSEErrorSchema
])
